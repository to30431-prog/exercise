export type Subject = 'chinese' | 'math' | 'life' | 'english' | 'logic' | 'minnan' | 'mixed';

export type BottomTab = 'jewelry' | 'challenge' | 'appraiser' | 'canvas' | 'parent';

export interface Grade2Question {
  id: string;
  subject: Exclude<Subject, 'mixed'>;
  topic: string;
  question: string;
  options: [string, string, string, string];
  answer: string;
  explanation: string;
  isCustom?: boolean;
  audioUrl?: string; // 閩南話真人音檔（public/minnan/，原樣播放）
}

export interface BatchResult {
  qIndex: number;
  isCorrect: boolean;
  feedback: string;
}

export interface MathProblem {
  id: string;
  subject: Subject;
  topic: string;
  question: string;
  answer: string;
  options: string[];
  explanation: string;
  type: 'handwriting' | 'choice';
  status: 'pending' | 'current' | 'correct' | 'incorrect' | 'checking';
  userChoice?: string;
  userImage?: string; // 儲存使用者的手寫或選擇截圖
  aiFeedback?: string; // 儲存解析或 AI 的評語
  isAiGenerated?: boolean;
  audioUrl?: string;
  // 學習動機升級（皆選填，舊快取／舊存檔沒有這些欄位也能正常讀）：
  isDueWrongReview?: boolean; // 到期錯題重出（自適應排序時永遠優先，不被難度排序擠掉）
  firstChoice?: string; // 第一次作答的選項（計分、錯題本、自適應都看第一次）
  firstCorrect?: boolean; // 第一次是否答對
  attemptCount?: number; // 本題已嘗試次數（含第一次）
  retryCorrect?: boolean; // 答錯後重試想出來了（給堅持稱讚；獎勵每題封頂不重複給）
  wrongChoices?: string[]; // 已選錯的選項（重試時灰掉，避免重複點）
}

export type AppScreen = 'Home' | 'Practice' | 'Review' | 'Result';

export interface ExerciseConfig {
  subject: Subject;
  count: number;
}

// 庫洛米與魔法卡片庫項目（支援家長批次上傳照片與審核、精靈島獎勵櫃台混抽）
export interface GachaCard {
  id: string;
  title: string;
  series: 'kuromi' | 'jewelry' | 'magic' | 'custom';
  rarity: 'SSR' | 'SR' | 'R';
  imageUrl?: string; // 家長上傳的 base64 照片或 Google Drive 雲端圖床網址
  emoji: string;
  description: string;
  approved: boolean; // 家長後台審核通過才進入抽獎池
  unlocked: boolean; // 雨晨是否已抽到
  unlockedCount: number;
  unlockedAt?: string;
  isCloudSynced?: boolean; // 是否已同步至 GAS 雲端硬碟
  cloudFileId?: string; // GAS / Google Drive 檔案 ID
  updatedAt?: string;
}

// 抽卡歷史紀錄
export interface GachaHistoryEntry {
  id: string;
  cardId: string;
  cardTitle: string;
  rarity: 'SSR' | 'SR' | 'R';
  emoji: string;
  drawnAt: string;
}

// 舊版真實生活獎勵卡定義。願望卡改制後不再用魔法能量兌換：
// 內建五種已遷移為願望卡 templateId（見 services/wishCardCatalog.ts），
// 家長自訂願望保留定義、由家長後台手動發放，不進精靈島抽獎池。
// costPoints / unlockedCount / redeemedCount / pendingRedeem 僅供舊資料遷移讀取。
export interface RewardCardItem {
  id: string;
  title: string;
  emoji: string;
  costPoints: number;
  unlockedCount: number; // 舊制已擁有張數（遷移用）
  redeemedCount: number; // 舊制家長已勾選兌換次數（遷移為歷史已實現）
  pendingRedeem: boolean; // 舊制是否正等待家長勾選完成（遷移用）
}

// 願望卡券包紀錄（wish-sync v1）：一張抽到的願望卡一筆，帳本在精靈島端。
export type WishCardStatus = 'pending' | 'requested' | 'redeemed';

export interface WishCardRecord {
  recordId: string;
  templateId: string;
  name: string;
  emoji: string;
  status: WishCardStatus; // pending 持有中 / requested 待實現 / redeemed 已實現
  wonTimestamp: number;
}

// 教室 → 精靈島的願望卡事件（wish-sync v1），島上以 eventId 去重、ack 回覆。
export interface WishSyncEvent {
  eventId: string;
  type: 'use' | 'redeem' | 'migrate';
  recordId?: string;
  templateId?: string;
  name?: string;
  emoji?: string;
  status?: WishCardStatus;
  count?: number;
  createdAt: number;
}

// 畫布作品儲存
export interface SavedArtwork {
  id: string;
  title: string;
  dataUrl: string;
  createdAt: string;
  appraisalComment?: string;
  appraisalScore?: number;
}

// 錯題清單紀錄（記錄曾答錯的小二題目與答錯次數，供複習與精靈島特訓使用）
export interface WrongQuestionRecord {
  questionId: string;
  subject: Subject;
  topic: string;
  question: string;
  answer: string;
  wrongChoice?: string;
  wrongCount: number;
  lastWrongAt: string;
  lastWrongAtMs?: number; // 錯題間隔重出：答錯時間戳
  lastWrongRound?: number; // 錯題間隔重出：答錯時的抽題輪次
}

// 創角與換裝設定（預留與「3D 記帳精靈島」共用角色外觀）
export interface PlayerProfile {
  name: string;
  title: string;
  hairStyle: 'twin_tails' | 'long_wavy' | 'bob_cut' | 'princess_braid';
  hairColor: 'purple_dream' | 'berry_pink' | 'chestnut_brown' | 'starlight_gold';
  outfit: 'magic_robes' | 'kuromi_punk' | 'princess_dress' | 'island_explorer';
  accessory: 'witch_hat' | 'kuromi_hood' | 'crystal_tiara' | 'star_wand';
  unlockedDecorations: string[]; // 預留未來購買的精靈島嶼裝飾 ID
}

// 隨行精靈狀態（預留與「3D 記帳精靈島」同步成長）
export interface CompanionPet {
  id: string;
  name: string;
  species: 'luna_cat' | 'baku_unicorn' | 'star_bunny' | 'crystal_fox';
  stage: 1 | 2 | 3; // 1: 幼年期, 2: 星光期, 3: 皇家覺醒期
  stageTitle: string;
  level: number;
  exp: number;
  mood: 'happy' | 'excited' | 'curious';
}

// 集中式狀態管理結構（持久化於 localStorage['magicAcademyState']）
export interface MagicAcademyState {
  version: number;
  coins: number; // 學院獎金 / 星星幣（答題與鑑定同步增加，用於購買島嶼裝飾或服飾）
  gachaCards: GachaCard[];
  gachaHistory: GachaHistoryEntry[];
  rewardCards: RewardCardItem[];
  answeredIds: string[];
  wrongQuestions: WrongQuestionRecord[];
  customQuestions: Grade2Question[];
  savedArtworks: SavedArtwork[];
  playerProfile: PlayerProfile;
  companionPet: CompanionPet;
}
