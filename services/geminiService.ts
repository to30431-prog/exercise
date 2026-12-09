import { MathProblem, ExerciseConfig, BatchResult, Subject, Grade2Question } from "../types";
import { GRADE2_QUESTIONS } from "../src/data/grade2Questions";

export const ANSWERED_IDS_KEY = 'yuchen_answered_ids';

// 隨機洗牌輔助函數 (Fisher-Yates)
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 讀取雨晨已作答過的題目 ID 清單
export const getAnsweredIds = (): string[] => {
  try {
    const raw = localStorage.getItem(ANSWERED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// 記錄雨晨已完成的題目 ID
export const recordAnsweredIds = (ids: string[]): void => {
  try {
    const existing = new Set(getAnsweredIds());
    ids.forEach(id => {
      // 只記錄本地題庫的 ID（避免無限膨脹）或全部記錄皆可
      if (id) existing.add(id);
    });
    localStorage.setItem(ANSWERED_IDS_KEY, JSON.stringify(Array.from(existing)));
  } catch (e) {
    console.error("Failed to save yuchen_answered_ids:", e);
  }
};

// 取得各科目的進度統計
export const getSubjectProgress = (subject: Subject): { answered: number; total: number } => {
  const answeredSet = new Set(getAnsweredIds());
  const pool = subject === 'mixed'
    ? GRADE2_QUESTIONS
    : GRADE2_QUESTIONS.filter(q => q.subject === subject);
  const answeredCount = pool.filter(q => answeredSet.has(q.id)).length;
  return { answered: answeredCount, total: pool.length };
};

export interface DrawLocalResult {
  problems: MathProblem[];
  cycleReset: boolean;
  resetNotice?: string;
}

// 軌道一：從本地 108 課綱小二題庫抽取 5 題（嚴格防重複 + 刷完一輪自動重置輪迴）
export const drawLocalProblems = (config: ExerciseConfig): DrawLocalResult => {
  const count = config.count || 5;
  const pool: Grade2Question[] = config.subject === 'mixed'
    ? GRADE2_QUESTIONS
    : GRADE2_QUESTIONS.filter(q => q.subject === config.subject);

  const answeredIds = getAnsweredIds();
  const answeredSet = new Set(answeredIds);

  let unansweredPool = pool.filter(q => !answeredSet.has(q.id));
  let cycleReset = false;
  let resetNotice: string | undefined;

  // 若該科（或全部）未答題目不足 5 題（代表刷完一輪），自動重置該科紀錄並開啟新輪迴
  if (unansweredPool.length < count) {
    cycleReset = true;
    resetNotice = '🎉 恭喜完成一輪修煉，開啟新輪迴！';

    const poolIdSet = new Set(pool.map(q => q.id));
    const remainingAnswered = answeredIds.filter(id => !poolIdSet.has(id));
    try {
      localStorage.setItem(ANSWERED_IDS_KEY, JSON.stringify(remainingAnswered));
    } catch (e) {
      console.error("Failed to reset subject ids:", e);
    }

    // 優先把上一輪最後剩下的幾題納入，再從重置後的題庫補足 5 題
    const leftoverIds = new Set(unansweredPool.map(q => q.id));
    const freshPool = shuffleArray(pool.filter(q => !leftoverIds.has(q.id)));
    unansweredPool = [...shuffleArray(unansweredPool), ...freshPool];
  } else {
    unansweredPool = shuffleArray(unansweredPool);
  }

  const selected = unansweredPool.slice(0, count);

  // 立即將抽出的題目 ID 寫入 yuchen_answered_ids，確保每次抽題嚴格不重複
  recordAnsweredIds(selected.map(q => q.id));

  const problems: MathProblem[] = selected.map((q, idx) => ({
    id: q.id,
    subject: q.subject,
    topic: q.topic,
    question: q.question,
    options: shuffleArray([...q.options]), // 隨機打亂 4 個選項順序，防止背位置
    answer: q.answer,
    explanation: q.explanation,
    type: 'choice',
    status: idx === 0 ? 'current' : 'pending',
    isAiGenerated: false,
  }));

  return { problems, cycleReset, resetNotice };
};

export interface SummonAiResult {
  problems: MathProblem[];
  fallbackUsed: boolean;
  notice?: string;
}

// 軌道二：召喚 AI 魔法新題（若 API 額度用盡或失敗，自動平滑切換回本地題庫並顯示友善提示，絕不報錯卡死）
export const summonAiProblems = async (config: ExerciseConfig): Promise<SummonAiResult> => {
  try {
    const response = await fetch("/api/generate-problems", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ config }),
    });

    if (!response.ok) {
      throw new Error(`API returned status ${response.status}`);
    }

    const data = await response.json();
    if (!data.problems || !Array.isArray(data.problems) || data.problems.length === 0) {
      throw new Error("Invalid AI problems format");
    }

    const formatted: MathProblem[] = data.problems.map((p: any, idx: number) => ({
      ...p,
      options: shuffleArray(Array.isArray(p.options) ? p.options : [p.answer]),
      type: 'choice',
      status: idx === 0 ? 'current' : 'pending',
      isAiGenerated: true,
    }));

    return {
      problems: formatted,
      fallbackUsed: false,
      notice: '✨ 成功召喚露娜老師的 AI 魔法新題！',
    };
  } catch (error) {
    console.warn("AI question generation unavailable, smoothly falling back to local Grade 2 bank:", error);
    const localResult = drawLocalProblems(config);
    return {
      problems: localResult.problems,
      fallbackUsed: true,
      notice: localResult.resetNotice
        ? `${localResult.resetNotice}（AI 魔法星塵休息中，已為雨晨切換至皇家本地題庫 ✨）`
        : '🧚‍♀️ AI 魔法星塵正在休息補充能量，已自動為雨晨切換至「108 課綱精選題庫」繼續冒險喔！',
    };
  }
};

// 保留相容的 generateProblems 介面（預設使用本地題庫零延遲出題）
export const generateProblems = async (config: ExerciseConfig): Promise<MathProblem[]> => {
  return drawLocalProblems(config).problems;
};

// 批改整批答案：若為選擇題（本地或 AI 結構化題庫），直接零延遲本地精準批改並提供溫柔解析，絕不因 API 配額卡死
export const checkBatchAnswers = async (problems: MathProblem[]): Promise<BatchResult[]> => {
  const allChoice = problems.every(p => p.type === 'choice' && p.userChoice !== undefined);
  if (allChoice) {
    return problems.map((p, idx) => {
      const isCorrect = String(p.userChoice).trim() === String(p.answer).trim();
      const prefix = isCorrect ? '🎉 答對囉！' : `💡 正確答案是「${p.answer}」。`;
      return {
        qIndex: idx,
        isCorrect,
        feedback: `${prefix}${p.explanation || '繼續加油喔！'}`
      };
    });
  }

  try {
    const response = await fetch("/api/check-batch-answers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ problems }),
    });

    if (!response.ok) {
      throw new Error("Batch check API error");
    }

    const data = await response.json();
    return data.results;
  } catch (err) {
    // 容錯保底：若為手寫或混合且 API 失敗，根據 userChoice 與 explanation 回傳結果
    return problems.map((p, idx) => {
      const isCorrect = p.userChoice ? String(p.userChoice).trim() === String(p.answer).trim() : true;
      return {
        qIndex: idx,
        isCorrect,
        feedback: p.explanation || (isCorrect ? '太棒了！完全正確 ✨' : `正確答案是「${p.answer}」，再接再厲喔！`)
      };
    });
  }
};

export const checkSingleAnswer = async (
  base64ImageOrChoice: string,
  expectedAnswer: string | number,
  userChoice?: string
): Promise<boolean> => {
  if (userChoice !== undefined) {
    return String(userChoice).trim() === String(expectedAnswer).trim();
  }

  try {
    const response = await fetch("/api/check-single-answer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ base64Image: base64ImageOrChoice, expectedAnswer }),
    });

    if (!response.ok) {
      throw new Error("Failed to check single answer");
    }

    const data = await response.json();
    return data.isCorrect;
  } catch {
    return false;
  }
};

export const textToSpeech = async (text: string): Promise<string | null> => {
  try {
    const response = await fetch("/api/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch speech");
    }

    const { base64Audio } = await response.json();
    if (base64Audio) {
      const pcmData = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      
      // RIFF chunk
      view.setUint32(0, 0x52494646, false); // "RIFF"
      view.setUint32(4, 36 + pcmData.length, true);
      view.setUint32(8, 0x57415645, false); // "WAVE"
      
      // fmt chunk
      view.setUint32(12, 0x666d7420, false); // "fmt "
      view.setUint32(16, 16, true); // chunk size
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, 24000, true); // Sample rate
      view.setUint32(28, 24000 * 2, true); // Byte rate
      view.setUint16(32, 2, true); // Block align
      view.setUint16(34, 16, true); // Bits per sample
      
      // data chunk
      view.setUint32(36, 0x64617461, false); // "data"
      view.setUint32(40, pcmData.length, true);
      
      const wavBlob = new Blob([wavHeader, pcmData], { type: 'audio/wav' });
      return URL.createObjectURL(wavBlob);
    }
  } catch (error) {
    // 靜默退回瀏覽器內建語音合成 Web Speech API
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'zh-TW';
        utterance.rate = 0.95;
        utterance.pitch = 1.15;
        window.speechSynthesis.speak(utterance);
      } catch {
        // ignore
      }
    }
  }
  return null;
};
