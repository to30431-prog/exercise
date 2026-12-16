import { MathProblem, ExerciseConfig, BatchResult, Subject, Grade2Question, GachaCard, RewardCardItem, SavedArtwork } from "../types";
import { GRADE2_QUESTIONS } from "../src/data/grade2Questions";
import { speakText, fetchAiTtsAudioUrl, isAiTtsEnabled } from "../src/services/speechService";

export const ANSWERED_IDS_KEY = 'yuchen_answered_ids';
export const MAGIC_ENERGY_KEY = 'yuchen_magic_energy';
export const GACHA_CARDS_KEY = 'yuchen_gacha_cards_v1';
export const REWARD_CARDS_KEY = 'yuchen_reward_cards_v1';
export const CUSTOM_QUESTIONS_KEY = 'yuchen_custom_questions_v1';
export const SAVED_ARTWORKS_KEY = 'yuchen_saved_artworks_v1';

// 預設庫洛米與魔法首飾抽獎卡片庫（已審核通過，並支援家長後台新增/批次上傳照片與審核開關）
export const DEFAULT_GACHA_CARDS: GachaCard[] = [
  {
    id: 'kuromi_001',
    title: '庫洛米・甜酷闇黑女王',
    series: 'kuromi',
    rarity: 'SSR',
    emoji: '😈',
    description: '戴著粉紅骷髏頭巾的庫洛米，擁有最閃耀的甜酷魔法能量！',
    approved: true,
    unlocked: true,
    unlockedCount: 1,
    unlockedAt: '初始魔法禮盒'
  },
  {
    id: 'kuromi_002',
    title: '庫洛米 & 巴庫・星空飛行',
    series: 'kuromi',
    rarity: 'SSR',
    emoji: '🦄',
    description: '庫洛米騎著最忠實的好夥伴巴庫，在紫羅蘭夜空中散播歡樂！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'kuromi_003',
    title: '庫洛米・草莓下午茶派對',
    series: 'kuromi',
    rarity: 'SR',
    emoji: '🍓',
    description: '最喜歡寫日記和吃草莓蛋糕的庫洛米，少女心滿滿的限定卡！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'kuromi_004',
    title: '庫洛米・紫晶魔法音符',
    series: 'kuromi',
    rarity: 'SR',
    emoji: '🎵',
    description: '彈奏搖滾又可愛的魔法樂章，讓每天寫功課都充滿活力！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'kuromi_005',
    title: '庫洛米・黑色蝴蝶結披風',
    series: 'kuromi',
    rarity: 'R',
    emoji: '🎀',
    description: '帥氣又俏皮的蝴蝶結魔法披風，守護雨晨的每一次挑戰！',
    approved: true,
    unlocked: true,
    unlockedCount: 1,
    unlockedAt: '初始魔法禮盒'
  },
  {
    id: 'jewelry_001',
    title: '星光粉鑽皇冠戒指',
    series: 'jewelry',
    rarity: 'SSR',
    emoji: '💍',
    description: '只有完成小二魔法修煉的小公主才能佩戴的傳說粉鑽皇冠戒！',
    approved: true,
    unlocked: true,
    unlockedCount: 1,
    unlockedAt: '初始魔法禮盒'
  },
  {
    id: 'jewelry_002',
    title: '月光紫水晶蝴蝶項鍊',
    series: 'jewelry',
    rarity: 'SR',
    emoji: '📿',
    description: '在月光下會閃閃發亮的紫水晶項鍊，帶來滿滿的智慧祝福。',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'jewelry_003',
    title: '彩虹獨角獸琉璃手鍊',
    series: 'jewelry',
    rarity: 'SR',
    emoji: '💎',
    description: '串滿七彩琉璃珠寶的魔法手鍊，每一顆都代表雨晨的努力！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'jewelry_004',
    title: '櫻花珍珠魔法耳夾',
    series: 'jewelry',
    rarity: 'R',
    emoji: '🌸',
    description: '粉嫩櫻花搭配圓潤小珍珠，戴上後心情就像春天一樣溫暖！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  },
  {
    id: 'magic_001',
    title: '露娜老師的皇家星盤徽章',
    series: 'magic',
    rarity: 'SSR',
    emoji: '🌟',
    description: '象徵精通 108 課綱四大領域的最高榮譽黃金星盤徽章！',
    approved: true,
    unlocked: false,
    unlockedCount: 0
  }
];

// 預設獎勵卡（可在首飾盒兌換或檢視，並在家長後台勾選核銷）
export const DEFAULT_REWARD_CARDS: RewardCardItem[] = [
  {
    id: 'reward_001',
    title: '看一集喜歡的卡通（30分鐘）',
    emoji: '📺',
    costPoints: 100,
    unlockedCount: 1,
    redeemedCount: 0,
    pendingRedeem: true
  },
  {
    id: 'reward_002',
    title: '挑選一個美味布丁或小點心',
    emoji: '🍮',
    costPoints: 100,
    unlockedCount: 1,
    redeemedCount: 1,
    pendingRedeem: false
  },
  {
    id: 'reward_003',
    title: '週末去公園或遊樂園玩耍',
    emoji: '🎡',
    costPoints: 200,
    unlockedCount: 0,
    redeemedCount: 0,
    pendingRedeem: false
  },
  {
    id: 'reward_004',
    title: '挑選一張喜歡的庫洛米貼紙/文具',
    emoji: '🎀',
    costPoints: 150,
    unlockedCount: 1,
    redeemedCount: 0,
    pendingRedeem: true
  },
  {
    id: 'reward_005',
    title: '睡前爸媽多講一個魔法故事',
    emoji: '📖',
    costPoints: 80,
    unlockedCount: 0,
    redeemedCount: 0,
    pendingRedeem: false
  }
];

// 魔法能量點數讀寫（預設給雨晨 240 點魔法能量，可直接體驗 100 點開啟抽獎箱）
export const getMagicEnergy = (): number => {
  try {
    const raw = localStorage.getItem(MAGIC_ENERGY_KEY);
    if (raw === null) {
      localStorage.setItem(MAGIC_ENERGY_KEY, '240');
      return 240;
    }
    const parsed = parseInt(raw, 10);
    return isNaN(parsed) ? 240 : parsed;
  } catch {
    return 240;
  }
};

export const setMagicEnergy = (points: number): number => {
  const safePoints = Math.max(0, Math.round(points));
  try {
    localStorage.setItem(MAGIC_ENERGY_KEY, String(safePoints));
  } catch (e) {
    console.error("Failed to save magic energy:", e);
  }
  return safePoints;
};

// 讀取與儲存庫洛米/首飾抽獎卡片庫
export const getGachaCards = (): GachaCard[] => {
  try {
    const raw = localStorage.getItem(GACHA_CARDS_KEY);
    if (!raw) {
      localStorage.setItem(GACHA_CARDS_KEY, JSON.stringify(DEFAULT_GACHA_CARDS));
      return DEFAULT_GACHA_CARDS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_GACHA_CARDS;
  } catch {
    return DEFAULT_GACHA_CARDS;
  }
};

export const saveGachaCards = (cards: GachaCard[]): void => {
  try {
    localStorage.setItem(GACHA_CARDS_KEY, JSON.stringify(cards));
  } catch (e) {
    console.error("Failed to save gacha cards:", e);
  }
};

// 讀取與儲存獎勵卡
export const getRewardCards = (): RewardCardItem[] => {
  try {
    const raw = localStorage.getItem(REWARD_CARDS_KEY);
    if (!raw) {
      localStorage.setItem(REWARD_CARDS_KEY, JSON.stringify(DEFAULT_REWARD_CARDS));
      return DEFAULT_REWARD_CARDS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_REWARD_CARDS;
  } catch {
    return DEFAULT_REWARD_CARDS;
  }
};

export const saveRewardCards = (rewards: RewardCardItem[]): void => {
  try {
    localStorage.setItem(REWARD_CARDS_KEY, JSON.stringify(rewards));
  } catch (e) {
    console.error("Failed to save reward cards:", e);
  }
};

// 讀取與儲存畫布作品集
export const getSavedArtworks = (): SavedArtwork[] => {
  try {
    const raw = localStorage.getItem(SAVED_ARTWORKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveArtworks = (artworks: SavedArtwork[]): void => {
  try {
    localStorage.setItem(SAVED_ARTWORKS_KEY, JSON.stringify(artworks));
  } catch (e) {
    console.error("Failed to save artworks:", e);
  }
};

// 讀取與儲存家長自訂題庫（與內建題庫合併抽題）
export const getCustomQuestions = (): Grade2Question[] => {
  try {
    const raw = localStorage.getItem(CUSTOM_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveCustomQuestions = (questions: Grade2Question[]): void => {
  try {
    localStorage.setItem(CUSTOM_QUESTIONS_KEY, JSON.stringify(questions));
  } catch (e) {
    console.error("Failed to save custom questions:", e);
  }
};

export const getAllGrade2Questions = (): Grade2Question[] => {
  return [...getCustomQuestions(), ...GRADE2_QUESTIONS];
};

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
  const allQuestions = getAllGrade2Questions();
  const pool = subject === 'mixed'
    ? allQuestions
    : allQuestions.filter(q => q.subject === subject);
  const answeredCount = pool.filter(q => answeredSet.has(q.id)).length;
  return { answered: answeredCount, total: pool.length };
};

export interface DrawLocalResult {
  problems: MathProblem[];
  cycleReset: boolean;
  resetNotice?: string;
}

// 抽題輪次計數（錯題間隔重出用：答錯後至少隔 1 天或 3 輪才優先重出）
export const QUIZ_ROUND_KEY = 'yuchen_quiz_round_counter';
export const WRONG_REVIEW_DELAY_MS = 24 * 60 * 60 * 1000;
export const WRONG_REVIEW_DELAY_ROUNDS = 3;
export const WRONG_REVIEW_MAX_PER_ROUND = 2;

export const getQuizRound = (): number => {
  try {
    const parsed = parseInt(localStorage.getItem(QUIZ_ROUND_KEY) || '0', 10);
    return isNaN(parsed) ? 0 : parsed;
  } catch {
    return 0;
  }
};

const bumpQuizRound = (): number => {
  const next = getQuizRound() + 1;
  try {
    localStorage.setItem(QUIZ_ROUND_KEY, String(next));
  } catch {
    // ignore
  }
  return next;
};

// 錯題紀錄存在集中式狀態 magicAcademyState.wrongQuestions（見 academyStateService）。
interface WrongRecordLike {
  questionId: string;
  lastWrongAtMs?: number;
  lastWrongRound?: number;
}

export const getWrongRecords = (): WrongRecordLike[] => {
  try {
    const raw = localStorage.getItem('magicAcademyState');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.wrongQuestions) ? parsed.wrongQuestions : [];
  } catch {
    return [];
  }
};

// 到期錯題：答錯已滿 1 天，或已隔 3 輪；舊紀錄沒有時間/輪次欄位視為已到期。
export const isWrongDue = (
  record: WrongRecordLike,
  nowMs: number,
  currentRound: number
): boolean => {
  if (typeof record.lastWrongAtMs !== 'number' && typeof record.lastWrongRound !== 'number') {
    return true;
  }
  const timeDue =
    typeof record.lastWrongAtMs === 'number' &&
    nowMs - record.lastWrongAtMs >= WRONG_REVIEW_DELAY_MS;
  const roundDue =
    typeof record.lastWrongRound === 'number' &&
    currentRound - record.lastWrongRound >= WRONG_REVIEW_DELAY_ROUNDS;
  return timeDue || roundDue;
};

// 軌道一：從本地題庫抽 5 題。
// 優先序：到期錯題（每輪最多 2 題，避免整輪都是複習）→ 未答過 → 其餘到期錯題
// → 已答過的一般題 → 未到期的錯題（最後才補，確保間隔）。
// 家長自訂題與內建題合併在同一池（getAllGrade2Questions）；AI 題走軌道二。
export const drawLocalProblems = (config: ExerciseConfig): DrawLocalResult => {
  const count = config.count || 5;
  const currentRound = bumpQuizRound();
  const nowMs = Date.now();
  const allQuestions = getAllGrade2Questions();
  const pool: Grade2Question[] = config.subject === 'mixed'
    ? allQuestions
    : allQuestions.filter(q => q.subject === config.subject);

  const answeredIds = getAnsweredIds();
  const answeredSet = new Set(answeredIds);
  const wrongById = new Map(getWrongRecords().map(r => [r.questionId, r]));

  const dueWrong: Grade2Question[] = [];
  const notDueWrong: Grade2Question[] = [];
  const unanswered: Grade2Question[] = [];
  const answeredNormal: Grade2Question[] = [];
  for (const q of pool) {
    const wrong = wrongById.get(q.id);
    if (wrong) {
      (isWrongDue(wrong, nowMs, currentRound) ? dueWrong : notDueWrong).push(q);
    } else if (!answeredSet.has(q.id)) {
      unanswered.push(q);
    } else {
      answeredNormal.push(q);
    }
  }

  const shuffledDueWrong = shuffleArray(dueWrong);
  const ordered: Grade2Question[] = [
    ...shuffledDueWrong.slice(0, WRONG_REVIEW_MAX_PER_ROUND),
    ...shuffleArray(unanswered),
    ...shuffledDueWrong.slice(WRONG_REVIEW_MAX_PER_ROUND),
    ...shuffleArray(answeredNormal),
    ...shuffleArray(notDueWrong),
  ];

  // 未答題不足以補滿一輪（且沒有到期錯題可補）代表本輪修煉完成，重置該科已答紀錄開新輪迴。
  let cycleReset = false;
  let resetNotice: string | undefined;
  const freshAvailable = unanswered.length + dueWrong.length;
  if (freshAvailable < count && pool.length >= count) {
    cycleReset = true;
    resetNotice = '🎉 恭喜完成一輪修煉，開啟新輪迴！';
    const poolIdSet = new Set(pool.map(q => q.id));
    const remainingAnswered = answeredIds.filter(id => !poolIdSet.has(id));
    try {
      localStorage.setItem(ANSWERED_IDS_KEY, JSON.stringify(remainingAnswered));
    } catch (e) {
      console.error("Failed to reset subject ids:", e);
    }
  }

  const selected = ordered.slice(0, count);
  recordAnsweredIds(selected.map(q => q.id));

  const problems: MathProblem[] = selected.map((q, idx) => ({
    id: q.id,
    subject: q.subject,
    topic: q.topic,
    question: q.question,
    options: shuffleArray([...q.options]),
    answer: q.answer,
    explanation: q.explanation,
    type: 'choice',
    status: idx === 0 ? 'current' : 'pending',
    isAiGenerated: false,
    audioUrl: q.audioUrl,
  }));

  return { problems, cycleReset, resetNotice };
};

export interface SummonAiResult {
  problems: MathProblem[];
  fallbackUsed: boolean;
  notice?: string;
}

// 軌道二：召喚 AI 魔法新題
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

export const generateProblems = async (config: ExerciseConfig): Promise<MathProblem[]> => {
  return drawLocalProblems(config).problems;
};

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

export interface AppraisalReport {
  itemTitle: string;
  rarity: string;
  score: number;
  bonusPoints: number;
  comment: string;
}

export const appraiseMagicItem = async (
  base64Image: string,
  title: string,
  category: string
): Promise<AppraisalReport> => {
  try {
    const response = await fetch("/api/appraise-item", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ base64Image, title, category }),
    });
    if (!response.ok) {
      throw new Error("Appraise API failed");
    }
    const data = await response.json();
    return data.appraisal;
  } catch {
    return {
      itemTitle: title ? `✨ 皇家璀璨・${title}` : "✨ 星光奇蹟魔法秘寶",
      rarity: "SSR 傳說神話級",
      score: 98,
      bonusPoints: 30,
      comment: "哇！露娜老師感受到滿滿的魔法能量！色彩和線條都超級有創意，真是一件獨一無二的傳說級寶物！💖"
    };
  }
};

export const textToSpeech = async (text: string): Promise<string | null> => {
  // 預設優先使用瀏覽器內建 zh-TW 語音，不消耗 AI 配額
  if (!isAiTtsEnabled()) {
    await speakText(text);
    return null;
  }
  const cachedOrFetchedUrl = await fetchAiTtsAudioUrl(text);
  if (cachedOrFetchedUrl) {
    return cachedOrFetchedUrl;
  }
  // 失敗或超額時自動降級使用瀏覽器內建語音
  await speakText(text);
  return null;
};
