import { Subject } from '../types';
import { ELF_ISLAND_ORIGINS, postMessageToIsland } from './cardCollectionSync';

// 精靈島考試事件 v1：完成一輪 5 題批改後通知開啟教室的精靈島視窗。
// 只送往精靈島正式版與本機開發 origin（嚴格 targetOrigin，不用 '*'）。
// 同一輪以題目+作答簽名在本機記下 eventId，重送沿用同一個 eventId，
// 島上以 eventId 去重，不會重複發獎勵。能量/獎金結算仍在教室端，不變。

export const EXAM_COMPLETE_TYPE = 'elf-island-exam-complete-v1';
const SENT_KEY = 'elfIslandExamSentV1';

export interface ExamCompleteEvent {
  type: typeof EXAM_COMPLETE_TYPE;
  eventId: string;
  subject: Subject;
  correctCount: number;
  total: 5;
  completedAt: string;
}

const makeEventId = (): string => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `exam-${crypto.randomUUID()}`;
    }
  } catch {
    // fall through
  }
  return `exam-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const loadSent = (): Record<string, ExamCompleteEvent> => {
  try {
    const raw = localStorage.getItem(SENT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const saveSent = (sent: Record<string, ExamCompleteEvent>): void => {
  try {
    // 只保留最近 50 輪，避免 localStorage 無限成長。
    const entries = Object.entries(sent).slice(-50);
    localStorage.setItem(SENT_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage quota errors
  }
};

// roundSignature：同一輪的穩定簽名（題目 id + 作答），用來防重發。
export const postExamComplete = (payload: {
  roundSignature: string;
  subject: Subject;
  correctCount: number;
  total: number;
}): ExamCompleteEvent | null => {
  if (payload.total !== 5) return null;
  const sent = loadSent();
  let event = sent[payload.roundSignature];
  if (!event) {
    event = {
      type: EXAM_COMPLETE_TYPE,
      eventId: makeEventId(),
      subject: payload.subject,
      correctCount: payload.correctCount,
      total: 5,
      completedAt: new Date().toISOString(),
    };
    sent[payload.roundSignature] = event;
    saveSent(sent);
  }
  // opener / 已握手的島上視窗（收藏同步共用路徑，精確 origin）。
  postMessageToIsland(event);
  // 若教室被島上以 iframe 嵌入，島上是 parent 而非 opener，一併送往 parent。
  try {
    if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
      for (const origin of ELF_ISLAND_ORIGINS) {
        window.parent.postMessage(event, origin);
      }
    }
  } catch {
    // ignore
  }
  return event;
};
