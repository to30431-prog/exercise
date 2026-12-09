export type Subject = 'math' | 'chinese' | 'english' | 'logic' | 'mixed';

export interface Grade2Question {
  id: string;
  subject: 'chinese' | 'math' | 'english' | 'logic';
  topic: string;
  question: string;
  options: [string, string, string, string];
  answer: string;
  explanation: string;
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
