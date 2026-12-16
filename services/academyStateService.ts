import {
  MagicAcademyState,
  PlayerProfile,
  CompanionPet,
  GachaCard,
  GachaHistoryEntry,
  RewardCardItem,
  Grade2Question,
  SavedArtwork,
  WrongQuestionRecord,
} from '../types';
import {
  DEFAULT_GACHA_CARDS,
  DEFAULT_REWARD_CARDS,
  ANSWERED_IDS_KEY,
  MAGIC_ENERGY_KEY,
  GACHA_CARDS_KEY,
  REWARD_CARDS_KEY,
  CUSTOM_QUESTIONS_KEY,
  SAVED_ARTWORKS_KEY,
  getQuizRound,
} from './geminiService';

export const MAGIC_ACADEMY_STATE_KEY = 'magicAcademyState';
export const PARENT_PIN_KEY = 'yuchen_parent_pin';
export const DEFAULT_PARENT_PIN = '0403';

export const getParentPin = (): string => {
  try {
    const saved = localStorage.getItem(PARENT_PIN_KEY);
    return saved && saved.trim().length >= 4 ? saved.trim() : DEFAULT_PARENT_PIN;
  } catch {
    return DEFAULT_PARENT_PIN;
  }
};

export const setParentPin = (newPin: string): string => {
  const cleaned = newPin.trim();
  const finalPin = cleaned.length >= 4 ? cleaned : DEFAULT_PARENT_PIN;
  try {
    localStorage.setItem(PARENT_PIN_KEY, finalPin);
  } catch (e) {
    console.error('Failed to save parent PIN:', e);
  }
  return finalPin;
};

export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  name: '雨晨',
  title: '小二星光魔法師',
  hairStyle: 'twin_tails',
  hairColor: 'purple_dream',
  outfit: 'magic_robes',
  accessory: 'witch_hat',
  unlockedDecorations: ['island_fountain_01', 'kuromi_arch_01'],
};

export const DEFAULT_COMPANION_PET: CompanionPet = {
  id: 'pet_luna_001',
  name: '露娜喵喵',
  species: 'luna_cat',
  stage: 2,
  stageTitle: '星光覺醒期',
  level: 5,
  exp: 60,
  mood: 'happy',
};

const safeParseJson = <T>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

// 初始化或從舊版分散 localStorage keys 無縫遷移至集中式 magicAcademyState
export const loadMagicAcademyState = (): MagicAcademyState => {
  try {
    const rawUnified = localStorage.getItem(MAGIC_ACADEMY_STATE_KEY);
    if (rawUnified) {
      const parsed = JSON.parse(rawUnified) as Partial<MagicAcademyState>;
      const migrated: MagicAcademyState = {
        version: 1,
        energy: typeof parsed.energy === 'number' ? parsed.energy : 240,
        coins: typeof parsed.coins === 'number' ? parsed.coins : 180,
        gachaCards: Array.isArray(parsed.gachaCards) && parsed.gachaCards.length > 0
          ? parsed.gachaCards
          : DEFAULT_GACHA_CARDS,
        gachaHistory: Array.isArray(parsed.gachaHistory) ? parsed.gachaHistory : [],
        rewardCards: Array.isArray(parsed.rewardCards) && parsed.rewardCards.length > 0
          ? parsed.rewardCards
          : DEFAULT_REWARD_CARDS,
        answeredIds: Array.isArray(parsed.answeredIds) ? parsed.answeredIds : [],
        wrongQuestions: Array.isArray(parsed.wrongQuestions) ? parsed.wrongQuestions : [],
        customQuestions: Array.isArray(parsed.customQuestions) ? parsed.customQuestions : [],
        savedArtworks: Array.isArray(parsed.savedArtworks) ? parsed.savedArtworks : [],
        playerProfile: parsed.playerProfile
          ? { ...DEFAULT_PLAYER_PROFILE, ...parsed.playerProfile }
          : DEFAULT_PLAYER_PROFILE,
        companionPet: parsed.companionPet
          ? { ...DEFAULT_COMPANION_PET, ...parsed.companionPet }
          : DEFAULT_COMPANION_PET,
      };
      syncLegacyKeys(migrated);
      return migrated;
    }

    // 首次建立集中式狀態：自動匯入舊有分散 keys 的資料，確保雨晨既有紀錄零遺失
    const legacyEnergyRaw = localStorage.getItem(MAGIC_ENERGY_KEY);
    const legacyEnergy = legacyEnergyRaw !== null ? parseInt(legacyEnergyRaw, 10) : 240;
    const legacyGachaCards = safeParseJson<GachaCard[]>(
      localStorage.getItem(GACHA_CARDS_KEY),
      DEFAULT_GACHA_CARDS
    );
    const legacyRewardCards = safeParseJson<RewardCardItem[]>(
      localStorage.getItem(REWARD_CARDS_KEY),
      DEFAULT_REWARD_CARDS
    );
    const legacyAnsweredIds = safeParseJson<string[]>(
      localStorage.getItem(ANSWERED_IDS_KEY),
      []
    );
    const legacyCustomQuestions = safeParseJson<Grade2Question[]>(
      localStorage.getItem(CUSTOM_QUESTIONS_KEY),
      []
    );
    const legacyArtworks = safeParseJson<SavedArtwork[]>(
      localStorage.getItem(SAVED_ARTWORKS_KEY),
      []
    );

    const initialState: MagicAcademyState = {
      version: 1,
      energy: isNaN(legacyEnergy) ? 240 : legacyEnergy,
      coins: 180, // 初始贈送 180 枚學院星星幣（可用於未來精靈島裝飾與換裝）
      gachaCards: legacyGachaCards.length > 0 ? legacyGachaCards : DEFAULT_GACHA_CARDS,
      gachaHistory: [],
      rewardCards: legacyRewardCards.length > 0 ? legacyRewardCards : DEFAULT_REWARD_CARDS,
      answeredIds: legacyAnsweredIds,
      wrongQuestions: [],
      customQuestions: legacyCustomQuestions,
      savedArtworks: legacyArtworks,
      playerProfile: DEFAULT_PLAYER_PROFILE,
      companionPet: DEFAULT_COMPANION_PET,
    };

    saveMagicAcademyState(initialState);
    return initialState;
  } catch (e) {
    console.error('Failed to load magicAcademyState:', e);
    return {
      version: 1,
      energy: 240,
      coins: 180,
      gachaCards: DEFAULT_GACHA_CARDS,
      gachaHistory: [],
      rewardCards: DEFAULT_REWARD_CARDS,
      answeredIds: [],
      wrongQuestions: [],
      customQuestions: [],
      savedArtworks: [],
      playerProfile: DEFAULT_PLAYER_PROFILE,
      companionPet: DEFAULT_COMPANION_PET,
    };
  }
};

// 同步回寫舊有 localStorage keys，確保題庫防重複與外部模組相容
const syncLegacyKeys = (state: MagicAcademyState) => {
  try {
    localStorage.setItem(MAGIC_ENERGY_KEY, String(state.energy));
    localStorage.setItem(GACHA_CARDS_KEY, JSON.stringify(state.gachaCards));
    localStorage.setItem(REWARD_CARDS_KEY, JSON.stringify(state.rewardCards));
    localStorage.setItem(ANSWERED_IDS_KEY, JSON.stringify(state.answeredIds));
    localStorage.setItem(CUSTOM_QUESTIONS_KEY, JSON.stringify(state.customQuestions));
    localStorage.setItem(SAVED_ARTWORKS_KEY, JSON.stringify(state.savedArtworks));
  } catch {
    // ignore storage quota errors
  }
};

export const saveMagicAcademyState = (state: MagicAcademyState): MagicAcademyState => {
  const normalized: MagicAcademyState = {
    ...state,
    energy: Math.max(0, Math.round(state.energy)),
    coins: Math.max(0, Math.round(state.coins)),
  };
  try {
    localStorage.setItem(MAGIC_ACADEMY_STATE_KEY, JSON.stringify(normalized));
    syncLegacyKeys(normalized);
  } catch (e) {
    console.error('Failed to persist magicAcademyState:', e);
  }
  return normalized;
};

// 記錄錯題至集中式狀態（若已存在則累加次數，若訂正成功可移除或標記）
export const upsertWrongQuestions = (
  currentWrongList: WrongQuestionRecord[],
  newWrongs: Omit<WrongQuestionRecord, 'wrongCount' | 'lastWrongAt'>[]
): WrongQuestionRecord[] => {
  const map = new Map<string, WrongQuestionRecord>();
  currentWrongList.forEach(item => map.set(item.questionId, item));

  const nowStr = new Date().toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' });
  const nowMs = Date.now();
  const currentRound = getQuizRound();
  newWrongs.forEach(w => {
    const existing = map.get(w.questionId);
    if (existing) {
      map.set(w.questionId, {
        ...existing,
        wrongChoice: w.wrongChoice || existing.wrongChoice,
        wrongCount: existing.wrongCount + 1,
        lastWrongAt: nowStr,
        lastWrongAtMs: nowMs,
        lastWrongRound: currentRound,
      });
    } else {
      map.set(w.questionId, {
        ...w,
        wrongCount: 1,
        lastWrongAt: nowStr,
        lastWrongAtMs: nowMs,
        lastWrongRound: currentRound,
      });
    }
  });

  return Array.from(map.values());
};

// 當雨晨在魔法訂正成功後，從待複習錯題清單移除該題，並給予隨行精靈經驗值
export const resolveWrongQuestion = (
  currentWrongList: WrongQuestionRecord[],
  questionId: string
): WrongQuestionRecord[] => {
  return currentWrongList.filter(item => item.questionId !== questionId);
};

// 隨行精靈獲得經驗值並自動升級與進化階段
export const addCompanionExp = (pet: CompanionPet, gainedExp: number): CompanionPet => {
  let newExp = pet.exp + gainedExp;
  let newLevel = pet.level;
  while (newExp >= 100) {
    newExp -= 100;
    newLevel += 1;
  }
  const newStage: 1 | 2 | 3 = newLevel >= 10 ? 3 : newLevel >= 4 ? 2 : 1;
  const stageTitles: Record<1 | 2 | 3, string> = {
    1: '萌芽幼年期',
    2: '星光覺醒期',
    3: '皇家守護期',
  };
  return {
    ...pet,
    level: newLevel,
    exp: newExp,
    stage: newStage,
    stageTitle: stageTitles[newStage],
  };
};

// 記錄抽卡紀錄（保留最近 25 筆）
export const appendGachaHistory = (
  history: GachaHistoryEntry[],
  card: GachaCard
): GachaHistoryEntry[] => {
  const entry: GachaHistoryEntry = {
    id: `draw_${Date.now()}`,
    cardId: card.id,
    cardTitle: card.title,
    rarity: card.rarity,
    emoji: card.emoji,
    drawnAt: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
  };
  return [entry, ...history].slice(0, 25);
};
