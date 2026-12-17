// 學習動機升級（學院端）：即時回饋文案、難度推導、自適應出題狀態、進步總結。
//
// 設計原則（依「孩子能打遊戲 6 小時、寫不了 10 分鐘作業」的四個關鍵）：
// 1. 即時回饋：每題答完立刻動畫＋音效＋一句具體稱讚（指出用對的方法）。
// 2. 掌控感：答錯不羞辱、不扣分，給關鍵字提示與重試機會，自己想出來才前進。
// 3. 難度比能力高一點點：依每科近期第一次答對率調整目標難度，
//    目標答對率約 70–85%（跳一跳搆得到），錯題間隔重出永遠優先。
// 4. 進步視覺化：一輪結束給進步總結（今天學會什麼、比上次進步哪裡）。
//
// 紅線：不新增可刷獎勵。星星幣／精靈經驗維持每題上限 15 幣／20 點
//（第一次答對、重試答對、批改頁訂正答對三者只給一次，與舊制總額相同）；
// 待抽與每日 6 抽在精靈島端，本檔完全不碰。題庫內容不改，難度只用
// 現有欄位（科目／單元 topic／題幹／選項）推導。

import { Subject } from '../types';

export type DifficultyLevel = 1 | 2 | 3; // 1 簡單 / 2 剛剛好 / 3 挑戰

export interface QuestionLike {
  id?: string;
  subject: Subject;
  topic?: string;
  question: string;
  options?: string[];
}

// ---------------------------------------------------------------------------
// 難度推導：題庫沒有難度標籤，用現有欄位推導 1–3 級。
// 推導方式（分數累加，最後對應級別）：
// - 單元（topic）本身的認知負荷：兩步驟、閱讀理解、推理類 +2；
//   需要換算／辨析／規律的單元 +1；直接回憶型單元 +0。
// - 題幹長度：>24 字 +1、>40 字再 +1（閱讀負荷）。
// - 數學／邏輯數字大小：題幹出現 >=500 的數 +1；兩個以上百位數再 +1。
// - 逆向思考：題幹含「□」待填未知數 +1；比較／排序／估算／倍數標記 +1。
// - 選項長度：平均 >5 字 +1、>9 字再 +1（辨析負荷，如造句／閱讀選項）。
// 總分 <=1 → 1 級（簡單）；2–3 → 2 級（剛剛好）；>=4 → 3 級（挑戰）。
// ---------------------------------------------------------------------------

const HARD_TOPICS = new Set([
  '乘與加減兩步驟',
  '短文閱讀理解',
  '順序與推理',
  '生活推理',
  '識字造句標點閱讀',
  '第四單元・故事有意思',
]);

const MEDIUM_TOPICS = new Set([
  '加加減減',
  '乘法',
  '分裝與平分',
  '分數',
  '年月日',
  '公尺和公分',
  '1000以內的數',
  '多音字辨析',
  '部首與形近字',
  '照樣造句與詞語',
  '數字序列找規律',
  '圖形對稱與旋轉',
  '圖形與規律',
  '基礎問答句型',
  'Phonics 自然發音',
  '第三單元・好奇動手做',
  '身體健康與安全',
  '水空氣與環境',
  '季節與天氣',
  '閩南話・身體',
  '閩南話・自然',
  '閩南話・學校',
  '日常動作單字',
  '學校生活單字',
]);

export const deriveDifficulty = (q: QuestionLike): DifficultyLevel => {
  let score = 0;
  const topic = q.topic || '';
  if (HARD_TOPICS.has(topic)) score += 2;
  else if (MEDIUM_TOPICS.has(topic)) score += 1;

  const text = q.question || '';
  if (text.length > 24) score += 1;
  if (text.length > 40) score += 1;

  if (q.subject === 'math' || q.subject === 'logic') {
    const numbers = text.match(/\d+/g)?.map(Number) ?? [];
    if (numbers.some(n => n >= 500)) score += 1;
    // 兩個以上百位數參與運算，計算負荷再加一級
    if (numbers.filter(n => n >= 100).length >= 2) score += 1;
  }

  if (text.includes('□')) score += 1;
  // 比較／排序／估算／倍數等需要多想一步的題型標記
  if (/最大|最小|最接近|由小|由大|估估看|幾倍|倍數|排到|排一排/.test(text)) score += 1;
  // 生活情境判斷（怎麼做／應該怎麼做）比直接回憶難一級
  if (q.subject === 'life' && /怎麼|應該/.test(text)) score += 1;
  // 閩南話「看華語選台語」（選項含台羅拼音）比「聽台語選意思」難一級
  if (
    q.subject === 'minnan' &&
    (q.options ?? []).some(o => /（[^）]*[A-Za-z][^）]*）/.test(o))
  )
    score += 1;

  const options = q.options ?? [];
  if (options.length > 0) {
    const avgLen = options.reduce((sum, o) => sum + o.length, 0) / options.length;
    if (avgLen > 5) score += 1;
    if (avgLen > 9) score += 1;
  }

  if (score <= 1) return 1;
  if (score <= 3) return 2;
  return 3;
};

// ---------------------------------------------------------------------------
// 自適應狀態：每科一個目標難度（1–3 的浮點數，初始 1.6 偏簡單建立信心）。
// 更新規則（只看「第一次作答」，重試不算）：
// - 答對 +0.12、答錯 -0.42。不對稱步幅讓平衡點落在約 78% 答對率
//   （0.12p = 0.42(1-p) → p ≈ 0.78），落在目標區間 70–85% 內：
//   太簡單（連對）難度自己爬上去，太難（連錯）很快降下來。
// - 防亂猜：作答時間 < 1.2 秒視為疑似亂猜，完全不計入升降難依據
//   （8 歲讀完題幹＋4 個選項不可能這麼快；亂猜刷不出難度、也刷不出獎勵，
//   獎勵本來就只看答對與否且每題封頂）。
// 存檔：獨立 localStorage key，舊存檔沒有這個 key 時用預設值，
// 不動 magicAcademyState（卡片／券包／錯題本）任何欄位，完全相容。
// ---------------------------------------------------------------------------

export const ADAPTIVE_STORAGE_KEY = 'yuchen_adaptive_difficulty_v1';
export const GUESS_THRESHOLD_MS = 1200;
export const LEVEL_MIN = 1;
export const LEVEL_MAX = 3;
export const LEVEL_START = 1.6;
const STEP_CORRECT = 0.12;
const STEP_WRONG = 0.42;
const RECENT_WINDOW = 10;

export type AdaptiveSubject = Exclude<Subject, 'mixed'>;

export interface SubjectAdaptiveState {
  level: number; // 1–3 浮點目標難度
  recent: boolean[]; // 最近第一次作答對錯（最多 10 筆，僅供顯示與檢視）
  counted: number; // 累計計入自適應的第一次作答數
}

export interface RoundSummaryRecord {
  subject: Subject;
  date: string; // YYYY-MM-DD（本機日期）
  firstCorrect: number;
  retryCorrect: number;
  total: number;
  topicsLearned: string[];
}

export interface AdaptiveState {
  version: 1;
  subjects: Partial<Record<AdaptiveSubject, SubjectAdaptiveState>>;
  lastRoundBySubject: Partial<Record<Subject, RoundSummaryRecord>>;
}

export const emptyAdaptiveState = (): AdaptiveState => ({
  version: 1,
  subjects: {},
  lastRoundBySubject: {},
});

const clampLevel = (level: number): number =>
  Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, level));

// 解析存檔：任何格式不符（舊版、損壞、欄位缺失）都安全退回預設值，
// 不丟例外、不影響既有存檔。
export const parseAdaptiveState = (raw: string | null): AdaptiveState => {
  if (!raw) return emptyAdaptiveState();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyAdaptiveState();
    const state = emptyAdaptiveState();
    const subjects = parsed.subjects;
    if (subjects && typeof subjects === 'object') {
      for (const [key, value] of Object.entries(subjects)) {
        const v = value as Partial<SubjectAdaptiveState> | null;
        if (!v || typeof v !== 'object') continue;
        state.subjects[key as AdaptiveSubject] = {
          level:
            typeof v.level === 'number' && Number.isFinite(v.level)
              ? clampLevel(v.level)
              : LEVEL_START,
          recent: Array.isArray(v.recent)
            ? v.recent.filter((x): x is boolean => typeof x === 'boolean').slice(-RECENT_WINDOW)
            : [],
          counted:
            typeof v.counted === 'number' && Number.isFinite(v.counted) && v.counted > 0
              ? Math.floor(v.counted)
              : 0,
        };
      }
    }
    const lastRounds = parsed.lastRoundBySubject;
    if (lastRounds && typeof lastRounds === 'object') {
      for (const [key, value] of Object.entries(lastRounds)) {
        const v = value as Partial<RoundSummaryRecord> | null;
        if (!v || typeof v !== 'object') continue;
        if (typeof v.firstCorrect !== 'number' || typeof v.total !== 'number') continue;
        state.lastRoundBySubject[key as Subject] = {
          subject: key as Subject,
          date: typeof v.date === 'string' ? v.date : '',
          firstCorrect: v.firstCorrect,
          retryCorrect: typeof v.retryCorrect === 'number' ? v.retryCorrect : 0,
          total: v.total,
          topicsLearned: Array.isArray(v.topicsLearned)
            ? v.topicsLearned.filter((x): x is string => typeof x === 'string')
            : [],
        };
      }
    }
    return state;
  } catch {
    return emptyAdaptiveState();
  }
};

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const defaultStorage = (): StorageLike | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

export const loadAdaptiveState = (storage: StorageLike | null = defaultStorage()): AdaptiveState => {
  if (!storage) return emptyAdaptiveState();
  try {
    return parseAdaptiveState(storage.getItem(ADAPTIVE_STORAGE_KEY));
  } catch {
    return emptyAdaptiveState();
  }
};

export const saveAdaptiveState = (
  state: AdaptiveState,
  storage: StorageLike | null = defaultStorage()
): void => {
  if (!storage) return;
  try {
    storage.setItem(ADAPTIVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 儲存空間不足等錯誤不影響作答流程
  }
};

export const getSubjectLevel = (state: AdaptiveState, subject: Subject): number => {
  if (subject === 'mixed') return LEVEL_START;
  return state.subjects[subject]?.level ?? LEVEL_START;
};

// 目標難度級別（抽題排序用）：浮點 level 四捨五入到 1–3。
export const targetDifficulty = (state: AdaptiveState, subject: Subject): DifficultyLevel => {
  const level = getSubjectLevel(state, subject);
  return Math.min(3, Math.max(1, Math.round(level))) as DifficultyLevel;
};

export interface FirstAttemptOutcome {
  subject: Subject;
  correct: boolean;
  responseMs: number;
}

// 記錄一次第一次作答，回傳新狀態與是否計入（亂猜不計入）。
// 純函數：不直接寫 localStorage，呼叫端決定何時存檔。
export const recordFirstAttempt = (
  state: AdaptiveState,
  outcome: FirstAttemptOutcome
): { state: AdaptiveState; counted: boolean } => {
  if (outcome.subject === 'mixed') return { state, counted: false };
  if (outcome.responseMs < GUESS_THRESHOLD_MS) return { state, counted: false };

  const subject = outcome.subject;
  const prev = state.subjects[subject] ?? {
    level: LEVEL_START,
    recent: [],
    counted: 0,
  };
  const nextLevel = clampLevel(prev.level + (outcome.correct ? STEP_CORRECT : -STEP_WRONG));
  return {
    counted: true,
    state: {
      ...state,
      subjects: {
        ...state.subjects,
        [subject]: {
          level: nextLevel,
          recent: [...prev.recent, outcome.correct].slice(-RECENT_WINDOW),
          counted: prev.counted + 1,
        },
      },
    },
  };
};

// 近期答對率（顯示／驗證用）；沒有紀錄回傳 null。
export const recentAccuracy = (state: AdaptiveState, subject: Subject): number | null => {
  if (subject === 'mixed') return null;
  const recent = state.subjects[subject]?.recent ?? [];
  if (recent.length === 0) return null;
  return recent.filter(Boolean).length / recent.length;
};

// 依目標難度排序候選題：越接近目標級別越前面；同距離保持原順序
//（呼叫端先洗牌，排序穩定即可保留隨機性）。到期錯題不在這裡處理，
// 抽題端永遠先排到期錯題，自適應只排序一般題。
export const sortByDifficultyProximity = <T extends QuestionLike>(
  questions: T[],
  state: AdaptiveState
): T[] => {
  return questions
    .map((q, index) => ({
      q,
      index,
      distance: Math.abs(deriveDifficulty(q) - getSubjectLevel(state, q.subject)),
    }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .map(entry => entry.q);
};

// ---------------------------------------------------------------------------
// 即時回饋文案：短句、大字，雨晨 8 歲認字有限，所以一句話講完，
// 而且稱讚要「具體指出用對的方法」，不是空泛的「好棒」。
// 依科目／單元／題幹關鍵字生成；同一題固定同一句（用 id 雜湊挑變體），
// 不同題之間有變化，不會每題都同一句。
// ---------------------------------------------------------------------------

const pickVariant = (variants: string[], seed: string): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return variants[hash % variants.length];
};

const praiseByTopic = (q: QuestionLike): string[] | null => {
  const topic = q.topic || '';
  const text = q.question || '';
  switch (q.subject) {
    case 'math':
      if (topic === '乘法' || /×/.test(text))
        return ['你用乘法口訣算出來了！', '乘法口訣記得很熟喔！', '你把乘法算對了！'];
      if (topic === '乘與加減兩步驟')
        return ['兩步驟你都算對了，厲害！', '你一步一步算，沒有亂掉！'];
      if (topic === '加加減減')
        return ['你一步一步算，算對了！', '進位退位你都注意到了！'];
      if (topic === '分數') return ['你看懂幾分之幾了！', '分數你分得很清楚！'];
      if (topic === '分裝與平分') return ['你平分得很公平！', '你分得剛剛好！'];
      if (topic === '年月日') return ['你把日期看懂了！', '年月日你記得很清楚！'];
      if (topic === '重量') return ['你知道哪個比較重了！', '重量單位你用對了！'];
      if (topic === '公尺和公分') return ['長度你量得很準！', '公尺公分你分清楚了！'];
      if (topic === '1000以內的數') return ['大數字你看懂了！', '位值你分得很清楚！'];
      if (topic === '平面圖形與立體形體') return ['你認出這個形狀了！', '圖形你看得很仔細！'];
      return ['你算得很仔細！', '數字你看得很清楚！'];
    case 'chinese':
      if (topic.includes('部首') || topic.includes('形近字'))
        return ['這個生字你記得部首！', '你看部首就認出字了！'];
      if (topic.includes('多音字')) return ['你分清楚這個字的讀音了！', '讀音你選對了！'];
      if (topic.includes('標點')) return ['標點符號你用對了！', '你知道這裡要用什麼符號！'];
      if (topic.includes('造句') || topic.includes('詞語'))
        return ['你造的句子很通順！', '這個詞你用得很對！'];
      if (topic.includes('閱讀') || topic.includes('故事'))
        return ['你讀懂故事的意思了！', '你把故事看得很仔細！'];
      return ['這個字你認得了！', '你讀得很仔細！'];
    case 'life':
      if (topic.includes('植物') || topic.includes('種子'))
        return ['你認識這種植物了！', '植物的祕密你知道了！'];
      if (topic.includes('動物')) return ['你認識這種動物了！', '動物的習性你記得！'];
      if (topic.includes('天氣') || topic.includes('季節'))
        return ['天氣的變化你看懂了！', '季節你分得很清楚！'];
      if (topic.includes('身體') || topic.includes('健康') || topic.includes('安全'))
        return ['你知道怎麼保護自己了！', '健康小知識你記得！'];
      return ['生活小知識你記得！', '你觀察得很仔細！'];
    case 'english':
      if (topic.includes('Phonics') || topic.includes('發音'))
        return ['你聽出這個發音了！', '字母的聲音你記得！'];
      if (topic.includes('問答') || topic.includes('句型'))
        return ['你聽懂這句英文了！', '英文句子你答對了！'];
      return ['你記得這個英文單字了！', '英文單字你認得了！'];
    case 'logic':
      if (topic.includes('規律') || topic.includes('序列'))
        return ['你找到規律了！', '你看出數字怎麼排了！'];
      if (topic.includes('對稱') || topic.includes('圖形'))
        return ['你看出圖形的祕密了！', '圖形你看得很仔細！'];
      if (topic.includes('順序') || topic.includes('推理'))
        return ['你想得很清楚，順序對了！', '你推理得很厲害！'];
      return ['你動腦筋想出來了！', '你想得很仔細！'];
    case 'minnan':
      return ['你聽懂台語了！', '台語你聽得很清楚！', '這個台語詞你記得！'];
    default:
      return null;
  }
};

// 第一次答對的具體稱讚。
export const praiseForCorrect = (q: QuestionLike): string => {
  const variants = praiseByTopic(q) ?? ['你答對了，很仔細！'];
  return pickVariant(variants, q.id || q.question);
};

// 重試答對：比一次答對更肯定「堅持」本身，動畫也更盛大（UI 端處理）。
export const praiseForRetryCorrect = (q: QuestionLike): string => {
  const variants = [
    '你沒有放棄，再想一次就答對了，這就是厲害！',
    '你堅持想下去，真的想出來了！',
    '錯了也不放棄，這就是最厲害的魔法！',
  ];
  return pickVariant(variants, (q.id || q.question) + ':retry');
};

// 答錯提示：溫和、給關鍵字與步驟，不揭答案、不羞辱。
// 關鍵字取題幹第一個「」引號內容；沒有就用單元步驟提示。
export const extractKeyword = (question: string): string | null => {
  const match = question.match(/「([^」]{1,12})」/);
  return match ? match[1] : null;
};

const hintBySubject = (q: QuestionLike): string => {
  const topic = q.topic || '';
  switch (q.subject) {
    case 'math':
      if (topic === '乘法' || /×/.test(q.question)) return '先想乘法口訣，慢慢唸一次';
      if (topic === '乘與加減兩步驟') return '先算第一步，再算第二步';
      if (topic === '加加減減') return '先看個位，再看十位，一步一步算';
      if (topic === '分數') return '先看下面分成幾份，再看上面拿幾份';
      if (topic === '分裝與平分') return '想想看，每一份要一樣多';
      return '先看清楚數字，再想用加、減還是乘';
    case 'chinese':
      if (topic.includes('部首') || topic.includes('形近字')) return '看字的部首，想想它跟什麼有關';
      if (topic.includes('多音字')) return '想想這個詞是什麼意思，再選讀音';
      if (topic.includes('標點')) return '唸唸看這句話，感覺一下語氣';
      if (topic.includes('閱讀') || topic.includes('故事')) return '回到故事裡找找看，答案在裡面';
      return '慢慢唸一次題目，想想意思';
    case 'english':
      if (topic.includes('Phonics') || topic.includes('發音')) return '聽聽看第一個字母的聲音';
      return '想想這個單字在生活裡是什麼';
    case 'logic':
      if (topic.includes('規律') || topic.includes('序列')) return '看看數字每次多了多少';
      if (topic.includes('對稱') || topic.includes('圖形')) return '想像把圖形對摺，兩邊一樣嗎';
      return '先想想順序，誰先誰後';
    case 'minnan':
      return '再聽一次真人唸台語，想想是什麼意思';
    case 'life':
      return '想想你在生活裡看過的樣子';
    default:
      return '慢慢想，你可以的';
  }
};

export const hintForWrong = (q: QuestionLike, attempt: number): string => {
  const keyword = extractKeyword(q.question);
  const step = hintBySubject(q);
  if (attempt <= 1) {
    return keyword
      ? `差一點點！先看關鍵字「${keyword}」，${step}，再試一次`
      : `差一點點！${step}，再試一次`;
  }
  // 第二次還沒對：提示再具體一點，但仍不直接給答案。
  return keyword
    ? `沒關係，我們慢慢來。關鍵字是「${keyword}」，${step}`
    : `沒關係，我們慢慢來。${step}`;
};

// ---------------------------------------------------------------------------
// 進步總結：一輪結束讀既有紀錄（上一輪同科目總結），沒有上次就只講今天。
// 不新增獎勵，純粹把進步「看得見」。
// ---------------------------------------------------------------------------

export interface RoundResultInput {
  subject: Subject;
  firstCorrect: number;
  retryCorrect: number;
  total: number;
  topicsLearned: string[];
}

export interface RoundSummary {
  headline: string;
  lines: string[];
  record: RoundSummaryRecord;
}

const todayString = (now: Date): string => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const buildRoundSummary = (
  state: AdaptiveState,
  result: RoundResultInput,
  now: Date = new Date()
): RoundSummary => {
  const topics = [...new Set(result.topicsLearned.filter(Boolean))];
  const record: RoundSummaryRecord = {
    subject: result.subject,
    date: todayString(now),
    firstCorrect: result.firstCorrect,
    retryCorrect: result.retryCorrect,
    total: result.total,
    topicsLearned: topics,
  };

  const lines: string[] = [];
  if (topics.length > 0) {
    lines.push(`今天學會了：${topics.join('、')}`);
  }
  lines.push(`第一次就答對 ${result.firstCorrect} / ${result.total} 題`);
  if (result.retryCorrect > 0) {
    lines.push(`有 ${result.retryCorrect} 題是重試想出來的，沒有放棄，很厲害！`);
  }

  const prev = state.lastRoundBySubject[result.subject];
  if (prev && prev.total > 0) {
    const prevRate = prev.firstCorrect / prev.total;
    const rate = result.total > 0 ? result.firstCorrect / result.total : 0;
    if (rate > prevRate) {
      lines.push(
        `比上次進步了！上次第一次答對 ${prev.firstCorrect} / ${prev.total} 題，這次 ${result.firstCorrect} / ${result.total} 題`
      );
    } else if (result.retryCorrect > prev.retryCorrect) {
      lines.push('比上次更堅持了，重試想出來的題目變多了！');
    } else if (rate === prevRate && result.firstCorrect > 0) {
      lines.push('和上次一樣穩，繼續保持！');
    } else {
      lines.push('今天有點難沒關係，錯題會再陪你練習一次');
    }
    const newTopics = topics.filter(t => !prev.topicsLearned.includes(t));
    if (newTopics.length > 0) {
      lines.push(`新學會的：${newTopics.join('、')}`);
    }
  }

  const headline =
    result.firstCorrect === result.total && result.total > 0
      ? '🌟 全部第一次就答對，太厲害了！'
      : result.retryCorrect > 0
        ? '💪 你沒有放棄，今天又變厲害了！'
        : '🌱 今天的魔法練習完成了！';

  return { headline, lines, record };
};

// 把本輪總結寫回狀態（純函數）。
export const recordRoundSummary = (
  state: AdaptiveState,
  record: RoundSummaryRecord
): AdaptiveState => ({
  ...state,
  lastRoundBySubject: {
    ...state.lastRoundBySubject,
    [record.subject]: record,
  },
});
