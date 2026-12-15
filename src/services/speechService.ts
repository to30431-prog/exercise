// 雨晨魔法教室：語音朗讀服務（優先使用瀏覽器內建 zh-TW 語音，零 AI 配額消耗）
// 若家長明確開啟 AI TTS，則具備文字快取、逾時保護與失敗自動降級至瀏覽器語音機制。

const AI_TTS_ENABLED_KEY = 'yuchen_ai_tts_enabled';
const AI_TTS_TIMEOUT_MS = 6000;
const AI_TTS_MAX_CACHE_ITEMS = 50;
const AI_TTS_QUOTA_COOLDOWN_MS = 5 * 60 * 1000; // 若遭遇 429/超額，冷卻 5 分鐘直接走瀏覽器語音

// 相同文字的 AI 音訊快取（key: 清理後文字, value: blob ObjectURL）
const aiAudioCache = new Map<string, string>();

let activeAudio: HTMLAudioElement | null = null;
let activeFetchController: AbortController | null = null;
let aiTtsCooldownUntil = 0;
let activeSessionId = 0;

/**
 * 讀取是否啟用 AI TTS（預設嚴格關閉，優先使用瀏覽器內建語音省配額）
 */
export const isAiTtsEnabled = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(AI_TTS_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
};

/**
 * 設定是否啟用 AI TTS（存於 localStorage）
 */
export const setAiTtsEnabled = (enabled: boolean): boolean => {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(AI_TTS_ENABLED_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
  }
  return enabled;
};

/**
 * 清理朗讀文字：
 * 1. 移除開頭任何「親切溫柔大姊姊/大姐姐…」提示詞前綴
 * 2. 過濾所有 Emoji、變體選擇器與裝飾性特殊符號
 * 3. 將填空底線（___）或空白括號轉為自然語氣，保留中文、英文、數字與常用標點/數學符號
 */
export const sanitizeTextForSpeech = (rawText: string): string => {
  if (!rawText) return '';

  let cleaned = rawText
    // 移除可能出現的朗讀角色提示詞前綴
    .replace(
      /^\s*(?:請)?(?:用)?親切溫柔大[姊姐]{2}(?:的)?(?:語氣)?(?:來)?(?:朗讀|唸出|說)?[：:\s]*/u,
      ''
    )
    // 移除 Emoji 與象形符號（含組合鍵帽、膚色修飾符、零寬連接符、變體選擇器）
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, ' ')
    .replace(/[\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[\u{FE00}-\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    // 額外用 Extended_Pictographic 清除殘留表情符號
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    // 將數學符號與常見填空符號轉為清晰口語或自然停頓
    .replace(/_{2,}/g, ' 多少 ')
    .replace(/[（(]\s*[）)]/g, ' 空格 ')
    .replace(/×/g, ' 乘以 ')
    .replace(/÷/g, ' 除以 ')
    // 過濾多餘裝飾符號，避免唸出怪字
    .replace(/[★☆●○◆◇■□▲△▼▽♪♫♬•·・※→←↑↓【】〔〕《》〈〉「」『』~～#|^`*_\\]/g, ' ')
    // 整理重複標點與空白
    .replace(/[！!]{2,}/g, '！')
    .replace(/[？?]{2,}/g, '？')
    .replace(/[。\.]{2,}/g, '。')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned;
};

/**
 * 挑選最合適的繁體中文（台灣 zh-TW）語音
 */
const pickTaiwanVoice = (): SpeechSynthesisVoice | null => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const isZhTw = (v: SpeechSynthesisVoice) =>
    /^zh[-_]tw$/i.test(v.lang) || v.lang.toLowerCase().includes('zh-tw') || v.lang.toLowerCase().includes('zh_tw');

  // 優先挑選台灣繁中且偏自然溫柔的女聲（如 Google 國語（臺灣）、Meijia、HsiaoChen）
  const twVoices = voices.filter(isZhTw);
  if (twVoices.length > 0) {
    const preferred = twVoices.find(v =>
      /meijia|hsiaochen|hsiaoyu|google|taiwan|臺灣|台灣|國語/i.test(v.name)
    );
    return preferred || twVoices[0];
  }

  // 次選其他繁體中文或中文語音
  const zhHant = voices.find(v => /zh[-_](hant|hk)/i.test(v.lang));
  if (zhHant) return zhHant;

  const anyZh = voices.find(v => v.lang.toLowerCase().startsWith('zh'));
  return anyZh || null;
};

/**
 * 立刻停止目前正在進行的所有語音朗讀與 AI TTS 請求
 */
export const stopSpeech = (): void => {
  activeSessionId += 1;

  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
};

/**
 * 使用瀏覽器內建繁體中文語音朗讀（zh-TW, rate ~0.9, 音調自然柔和）
 */
const speakWithBrowserSynthesis = (
  cleanedText: string,
  sessionId: number,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): Promise<boolean> => {
  return new Promise(resolve => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !cleanedText) {
      callbacks?.onEnd?.();
      resolve(false);
      return;
    }

    try {
      // 開始新朗讀前務必先 cancel，避免重疊或尾端殘留雜訊
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanedText);
      utterance.lang = 'zh-TW';
      utterance.rate = 0.9;
      utterance.pitch = 1.05;
      utterance.volume = 1;

      const selectedVoice = pickTaiwanVoice();
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      let finished = false;
      const finish = (ok: boolean) => {
        if (finished) return;
        finished = true;
        if (sessionId === activeSessionId) {
          callbacks?.onEnd?.();
        }
        resolve(ok);
      };

      utterance.onstart = () => {
        if (sessionId === activeSessionId) {
          callbacks?.onStart?.();
        }
      };

      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);

      // 安全保護：避免部分行動瀏覽器未觸發 onend 導致狀態永久卡住
      const estimatedMs = Math.max(4000, Math.min(30000, cleanedText.length * 420 + 2500));
      setTimeout(() => {
        if (!finished && !window.speechSynthesis.speaking) {
          finish(true);
        }
      }, estimatedMs);

      window.speechSynthesis.speak(utterance);
    } catch {
      callbacks?.onEnd?.();
      resolve(false);
    }
  });
};

const pcmBase64ToWavObjectUrl = (base64Audio: string): string => {
  const pcmData = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);

  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + pcmData.length, true);
  view.setUint32(8, 0x57415645, false); // "WAVE"

  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true);
  view.setUint32(28, 24000 * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, pcmData.length, true);

  const wavBlob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
  return URL.createObjectURL(wavBlob);
};

const putInAudioCache = (key: string, objectUrl: string) => {
  if (aiAudioCache.has(key)) {
    aiAudioCache.delete(key);
  }
  aiAudioCache.set(key, objectUrl);
  if (aiAudioCache.size > AI_TTS_MAX_CACHE_ITEMS) {
    const oldestKey = aiAudioCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = aiAudioCache.get(oldestKey);
      aiAudioCache.delete(oldestKey);
      if (oldestUrl) {
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {
          // ignore
        }
      }
    }
  }
};

/**
 * （僅在明確開啟 AI TTS 時呼叫）取得 AI 語音音檔 URL，含文字快取、逾時與超額冷卻保護
 */
export const fetchAiTtsAudioUrl = async (
  rawText: string,
  externalSignal?: AbortSignal
): Promise<string | null> => {
  const cleanedText = sanitizeTextForSpeech(rawText);
  if (!cleanedText) return null;

  // 若處於超額冷卻期，直接回傳 null 讓外層立刻走免費瀏覽器語音
  if (Date.now() < aiTtsCooldownUntil) {
    return null;
  }

  // 命中快取則直接回傳，不重複呼叫 API
  const cached = aiAudioCache.get(cleanedText);
  if (cached) {
    return cached;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TTS_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch('/api/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: cleanedText }),
      signal: controller.signal,
    });

    if (response.status === 429 || response.status === 503) {
      aiTtsCooldownUntil = Date.now() + AI_TTS_QUOTA_COOLDOWN_MS;
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (!data?.base64Audio) {
      return null;
    }

    const wavUrl = pcmBase64ToWavObjectUrl(data.base64Audio);
    putInAudioCache(cleanedText, wavUrl);
    return wavUrl;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
};

const playCachedAudioUrl = (
  audioUrl: string,
  sessionId: number,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): Promise<boolean> => {
  return new Promise(resolve => {
    try {
      const audio = new Audio(audioUrl);
      activeAudio = audio;

      const finish = (ok: boolean) => {
        if (activeAudio === audio) {
          activeAudio = null;
        }
        if (sessionId === activeSessionId) {
          callbacks?.onEnd?.();
        }
        resolve(ok);
      };

      audio.onplay = () => {
        if (sessionId === activeSessionId) {
          callbacks?.onStart?.();
        }
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      audio.play().catch(() => finish(false));
    } catch {
      resolve(false);
    }
  });
};

/**
 * 統一語音朗讀入口：
 * - 預設 100% 優先使用瀏覽器內建繁體中文語音（zh-TW, rate 0.9），完全不消耗 AI 配額
 * - 若使用者明確開啟 AI 語音選項，會先查文字快取，未命中才呼叫 API（含 6 秒逾時保護），
 *   一旦失敗或超額立即無縫降級回瀏覽器內建語音
 */
export const speakText = async (
  rawText: string,
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): Promise<void> => {
  const cleanedText = sanitizeTextForSpeech(rawText);
  if (!cleanedText) {
    callbacks?.onEnd?.();
    return;
  }

  // 每次開始新朗讀前，先清除前一次朗讀避免重疊或殘留雜訊
  stopSpeech();
  const sessionId = activeSessionId;

  // 預設模式：直接使用瀏覽器內建 zh-TW 語音（零 API 消耗）
  if (!isAiTtsEnabled()) {
    await speakWithBrowserSynthesis(cleanedText, sessionId, callbacks);
    return;
  }

  // 進階選用模式：AI TTS（含快取、逾時、自動降級保護）
  const controller = new AbortController();
  activeFetchController = controller;

  const audioUrl = await fetchAiTtsAudioUrl(cleanedText, controller.signal);

  if (activeFetchController === controller) {
    activeFetchController = null;
  }

  // 若在等待期間已被新的朗讀取代，直接結束
  if (sessionId !== activeSessionId) {
    return;
  }

  if (audioUrl) {
    const played = await playCachedAudioUrl(audioUrl, sessionId, callbacks);
    if (played || sessionId !== activeSessionId) {
      return;
    }
  }

  // AI 語音失敗、逾時或超額：自動降級改用瀏覽器內建語音，不中斷作答
  await speakWithBrowserSynthesis(cleanedText, sessionId, callbacks);
};
