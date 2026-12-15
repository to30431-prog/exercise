export type Subject = 'math' | 'chinese' | 'english' | 'logic' | 'mixed';

export type BottomTab = 'jewelry' | 'challenge' | 'appraiser' | 'canvas' | 'parent';

export interface Grade2Question {
  id: string;
  subject: 'chinese' | 'math' | 'english' | 'logic';
  topic: string;
  question: string;
  options: [string, string, string, string];
  answer: string;
  explanation: string;
  isCustom?: boolean;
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
}

export type AppScreen = 'Home' | 'Practice' | 'Review' | 'Result';

export interface ExerciseConfig {
  subject: Subject;
  count: number;
}

// 庫洛米與魔法卡片庫項目（支援家長批次上傳照片與審核、首飾盒 100 點抽獎）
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

// 真實生活獎勵卡（雨晨許願或抽到、家長後台勾選兌換）
export interface RewardCardItem {
  id: string;
  title: string;
  emoji: string;
  costPoints: number;
  unlockedCount: number; // 已擁有張數
  redeemedCount: number; // 家長已勾選兌換次數
  pendingRedeem: boolean; // 是否正等待家長勾選完成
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
  energy: number; // 魔法能量點數（100 點可開首飾盒抽獎箱）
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
