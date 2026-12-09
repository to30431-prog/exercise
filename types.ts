
export type Subject = 'math' | 'chinese' | 'english' | 'logic' | 'mixed';

export interface BatchResult {
  qIndex: number;
  isCorrect: boolean;
  feedback: string;
}

export interface MathProblem {
  id: number;
  subject: Subject;
  question: string;
  answer: string | number;
  options?: string[];
  type: 'handwriting' | 'choice';
  status: 'pending' | 'current' | 'correct' | 'incorrect' | 'checking';
  userImage?: string; // 儲存使用者的手寫截圖
  aiFeedback?: string; // 儲存 AI 的評語
}

export type AppScreen = 'Home' | 'Practice' | 'Review' | 'Result';

export interface ExerciseConfig {
  subject: Subject;
  count: number;
}
