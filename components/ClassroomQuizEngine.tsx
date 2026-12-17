import React, { useState, useEffect, useRef } from 'react';
import {
  AppScreen,
  CompanionPet,
  MathProblem,
  PlayerProfile,
  Subject,
  WrongQuestionRecord,
} from '../types';
import {
  drawLocalProblems,
  summonAiProblems,
  checkBatchAnswers,
  checkSingleAnswer,
  getSubjectProgress,
} from '../services/geminiService';
import {
  speakText,
  stopSpeech,
  isAutoReadEnabled,
  setAutoReadEnabled,
} from '../src/services/speechService';
import { SUBJECT_NAMES } from '../src/data/grade2Questions';
import { postExamComplete } from '../services/examEvent';
import {
  loadAdaptiveState,
  saveAdaptiveState,
  recordFirstAttempt,
  sortByDifficultyProximity,
  praiseForCorrect,
  praiseForRetryCorrect,
  hintForWrong,
  buildRoundSummary,
  recordRoundSummary,
  RoundSummary,
} from '../services/learningMotivation';
import DrawingBoard, { DrawingBoardHandle } from './DrawingBoard';
import Mascot from './Mascot';
import {
  ChevronLeft,
  Sparkles,
  Star,
  Gem,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Volume2,
  VolumeX,
  Wand2,
  Award,
  Gift,
  Coins,
  Shirt,
} from 'lucide-react';

const Confetti: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
    {[...Array(40)].map((_, i) => (
      <div
        key={i}
        className="absolute animate-bounce"
        style={{
          left: `${Math.random() * 100}%`,
          top: `-10%`,
          animation: `confetti-fall ${2 + Math.random() * 3}s linear forwards`,
          animationDelay: `${Math.random() * 1.5}s`,
        }}
      >
        <div
          className="w-4 h-4 rounded-sm rotate-45"
          style={{
            backgroundColor: ['#F472B6', '#60A5FA', '#FBBF24', '#A78BFA', '#34D399'][i % 5],
          }}
        />
      </div>
    ))}
    <style>{`@keyframes confetti-fall { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(110vh) rotate(720deg); opacity: 0; } }`}</style>
  </div>
);

// 即時回饋音效：用 WebAudio 合成，不需音檔。答對是上揚琶音、
// 重試答對是更盛大的小號角、答錯只有柔和的低音（不羞辱、不用錯誤蜂鳴）。
const playFeedbackSound = (kind: 'correct' | 'retryCorrect' | 'hint') => {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const notes =
      kind === 'correct'
        ? [523.25, 659.25, 783.99]
        : kind === 'retryCorrect'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
          : [392.0];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(kind === 'hint' ? 0.06 : 0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
    window.setTimeout(() => ctx.close().catch(() => undefined), 1200);
  } catch {
    // 音效失敗不影響作答
  }
};

// 答對星星爆發動畫（重試答對時星星更多、更大）。
const StarBurst: React.FC<{ big?: boolean }> = ({ big = false }) => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    {[...Array(big ? 28 : 16)].map((_, i) => {
      const angle = (i / (big ? 28 : 16)) * Math.PI * 2;
      const dist = (big ? 130 : 90) + (i % 4) * 22;
      return (
        <span
          key={i}
          className="absolute left-1/2 top-1/2"
          style={
            {
              fontSize: big ? 26 : 20,
              animation: `star-burst 0.9s ease-out forwards`,
              '--burst-x': `${Math.cos(angle) * dist}px`,
              '--burst-y': `${Math.sin(angle) * dist}px`,
            } as React.CSSProperties
          }
        >
          ⭐
        </span>
      );
    })}
    <style>{`
      @keyframes star-burst {
        0% { transform: translate(-50%, -50%) scale(0.4); opacity: 1; }
        100% { transform: translate(calc(-50% + var(--burst-x)), calc(-50% + var(--burst-y))) scale(1.15) rotate(160deg); opacity: 0; }
      }
      @keyframes feedback-pop {
        0% { transform: scale(0.7); opacity: 0; }
        60% { transform: scale(1.06); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
      }
      .feedback-pop { animation: feedback-pop 0.35s ease-out; }
      @media (prefers-reduced-motion: reduce) {
        .feedback-pop { animation: none; }
      }
    `}</style>
  </div>
);

/* 3D 卡通立體科目圖示（圓潤邊角、高光反光、內陰影與立體底座） */
export const Subject3DIcon: React.FC<{ subject: Subject }> = ({ subject }) => {
  switch (subject) {
    case 'mixed':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-fuchsia-400 via-purple-500 to-indigo-500"
          style={{ '--toy-shadow': '#6b21a8' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <defs>
              <linearGradient id="star3d" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="55%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#ea580c" />
              </linearGradient>
            </defs>
            <rect
              x="21"
              y="22"
              width="6"
              height="21"
              rx="3"
              transform="rotate(-35 24 32)"
              fill="#fde047"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <path
              d="M21 5 L25 13 L34 14.5 L27.5 20.5 L29 29.5 L21 25 L13 29.5 L14.5 20.5 L8 14.5 L17 13 Z"
              fill="url(#star3d)"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <ellipse
              cx="18"
              cy="13"
              rx="3"
              ry="1.5"
              transform="rotate(-20 18 13)"
              fill="#ffffff"
              opacity="0.8"
            />
          </svg>
        </div>
      );
    case 'chinese':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-rose-400 to-pink-500"
          style={{ '--toy-shadow': '#be123c' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <rect
              x="9"
              y="10"
              width="30"
              height="28"
              rx="6"
              fill="#fff1f2"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <path d="M24 11 V37" stroke="#f43f5e" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="13" y="16" width="7" height="3" rx="1.5" fill="#fb7185" />
            <rect x="13" y="22" width="7" height="3" rx="1.5" fill="#fda4af" />
            <circle cx="31" cy="21" r="4.5" fill="#facc15" />
            <ellipse cx="15" cy="13" rx="4" ry="1.2" fill="#ffffff" opacity="0.85" />
          </svg>
        </div>
      );
    case 'math':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-sky-400 to-blue-500"
          style={{ '--toy-shadow': '#0369a1' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <rect
              x="9"
              y="8"
              width="30"
              height="32"
              rx="7"
              fill="#eff6ff"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <rect x="13" y="12" width="22" height="8" rx="3" fill="#38bdf8" />
            <circle cx="17" cy="26" r="3.2" fill="#f43f5e" />
            <circle cx="24" cy="26" r="3.2" fill="#facc15" />
            <circle cx="31" cy="26" r="3.2" fill="#22c55e" />
            <circle cx="17" cy="34" r="3.2" fill="#a855f7" />
            <rect x="22" y="31.5" width="12" height="5" rx="2.5" fill="#f97316" />
          </svg>
        </div>
      );
    case 'english':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-amber-400 to-orange-500"
          style={{ '--toy-shadow': '#b45309' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <path
              d="M10 13 C10 9.5 13 7 17 7 H31 C35 7 38 9.5 38 13 V27 C38 30.5 35 33 31 33 H21 L14 39 V33 C11.5 32.5 10 30 10 27 Z"
              fill="#fffbeb"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <text
              x="24"
              y="25"
              textAnchor="middle"
              fill="#d97706"
              fontWeight="900"
              fontSize="14"
              fontFamily="Fredoka, sans-serif"
            >
              ABC
            </text>
            <ellipse cx="17" cy="11" rx="4.5" ry="1.5" fill="#ffffff" opacity="0.9" />
          </svg>
        </div>
      );
    case 'logic':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-emerald-400 to-teal-500"
          style={{ '--toy-shadow': '#047857' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <path
              d="M13 15 H21 C21 11.5 27 11.5 27 15 H34 C35.7 15 37 16.3 37 18 V25 C40.5 25 40.5 31 37 31 V36 C37 37.7 35.7 39 34 39 H13 C11.3 39 10 37.7 10 36 V18 C10 16.3 11.3 15 13 15 Z"
              fill="#ecfdf5"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="23.5" cy="27" r="4.5" fill="#10b981" />
            <ellipse cx="16" cy="19" rx="3.5" ry="1.4" fill="#ffffff" opacity="0.9" />
          </svg>
        </div>
      );
    case 'life':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-lime-400 to-green-500"
          style={{ '--toy-shadow': '#3f6212' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <circle cx="34" cy="14" r="6" fill="#fde047" stroke="#ffffff" strokeWidth="2" />
            <path d="M24 42 V26" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M24 28 C14 28 10 20 10 12 C19 12 24 18 24 28 Z" fill="#bbf7d0" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
            <path d="M24 24 C24 15 30 10 38 10 C38 19 33 24 24 24 Z" fill="#86efac" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'minnan':
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-teal-400 to-cyan-600"
          style={{ '--toy-shadow': '#155e75' } as React.CSSProperties}
        >
          <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow">
            <path d="M10 18 H24 L38 9 V39 L24 30 H10 Z" fill="#ecfeff" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" />
            <path d="M15 30 V38 a3.5 3.5 0 0 0 7 0 V30" fill="#67e8f9" stroke="#ffffff" strokeWidth="2" />
            <ellipse cx="16" cy="15" rx="4" ry="1.4" fill="#ffffff" opacity="0.9" />
          </svg>
        </div>
      );
    default:
      return (
        <div
          className="toy-icon-base w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center flex-shrink-0 bg-gradient-to-b from-fuchsia-400 to-purple-500"
          style={{ '--toy-shadow': '#6b21a8' } as React.CSSProperties}
        >
          <span className="text-2xl">⭐</span>
        </div>
      );
  }
};

const CACHE_KEY = 'magic_classroom_problems_v2';

const SUBJECT_BADGE_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  chinese: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-300', label: '國語文' },
  math: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300', label: '數學' },
  life: { bg: 'bg-lime-100', text: 'text-lime-700', border: 'border-lime-300', label: '生活探索' },
  english: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', label: '英文體驗' },
  logic: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', label: '邏輯思考' },
  minnan: { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-300', label: '閩南話' },
};

const PET_EMOJI_MAP: Record<CompanionPet['species'], string> = {
  luna_cat: '🐱',
  baku_unicorn: '🦄',
  star_bunny: '🐰',
  crystal_fox: '🦊',
};

const OUTFIT_EMOJI_MAP: Record<PlayerProfile['outfit'], string> = {
  magic_robes: '🧙‍♀️',
  kuromi_punk: '😈',
  princess_dress: '👗',
  island_explorer: '🧭',
};

const getTopicBadgeLabel = (problem?: MathProblem): string => {
  if (!problem) return '魔法修煉';
  const subjName = SUBJECT_NAMES[problem.subject as keyof typeof SUBJECT_NAMES] || '綜合';
  const topic = problem.topic || '基礎觀念';
  return `${subjName} · ${topic}`;
};

export interface ClassroomQuizEngineProps {
  coins: number;
  playerProfile: PlayerProfile;
  companionPet: CompanionPet;
  wrongQuestionsCount: number;
  onCompleteRound: (payload: {
    earnedCoins: number;
    earnedPetExp: number;
    wrongItems: Omit<WrongQuestionRecord, 'wrongCount' | 'lastWrongAt'>[];
    correctIds: string[];
  }) => void;
  onCorrectMistake: (payload: {
    questionId: string;
    earnedCoins: number;
    earnedPetExp: number;
  }) => void;
  onOpenJewelryBox: () => void;
  onOpenCharacterModal: () => void;
  onTriggerParentGate?: () => void;
  onShowBanner: (msg: string) => void;
}

const ClassroomQuizEngine: React.FC<ClassroomQuizEngineProps> = ({
  coins,
  playerProfile,
  companionPet,
  wrongQuestionsCount,
  onCompleteRound,
  onCorrectMistake,
  onOpenJewelryBox,
  onOpenCharacterModal,
  onTriggerParentGate,
  onShowBanner,
}) => {
  const [screen, setScreen] = useState<AppScreen>('Home');
  const [selectedSubject, setSelectedSubject] = useState<Subject>('mixed');
  const [problems, setProblems] = useState<MathProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [lastEarnedCoins, setLastEarnedCoins] = useState(0);
  const [feedback, setFeedback] = useState<string>('');
  const [mascotEmotion, setMascotEmotion] = useState<'idle' | 'happy' | 'thinking' | 'wrong'>('idle');
  const [correctionMode, setCorrectionMode] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoRead, setAutoRead] = useState<boolean>(() => isAutoReadEnabled());
  const [progressStats, setProgressStats] = useState<{ answered: number; total: number }>({
    answered: 0,
    total: 500,
  });
  // 每題即時回饋：答對稱讚 / 答錯提示重試 / 重試答對盛大肯定 / 公布答案。
  const [attemptFeedback, setAttemptFeedback] = useState<{
    kind: 'correct' | 'retryCorrect' | 'hint' | 'revealed';
    title: string;
    message: string;
  } | null>(null);
  const [roundSummary, setRoundSummary] = useState<RoundSummary | null>(null);
  const questionShownAtRef = useRef<number>(Date.now());

  const drawingBoardRef = useRef<DrawingBoardHandle>(null);
  const roundStartedAtRef = useRef<number>(Date.now());
  const urlSubjectHandledRef = useRef(false);
  const parentTapCountRef = useRef(0);
  const parentTapResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const parentLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const parentLongPressTriggeredRef = useRef(false);
  const ROUND_TOTAL = 5;

  useEffect(() => {
    return () => {
      if (parentTapResetTimerRef.current) clearTimeout(parentTapResetTimerRef.current);
      if (parentLongPressTimerRef.current) clearTimeout(parentLongPressTimerRef.current);
      stopSpeech();
    };
  }, []);

  const clearParentLongPress = () => {
    if (parentLongPressTimerRef.current) {
      clearTimeout(parentLongPressTimerRef.current);
      parentLongPressTimerRef.current = null;
    }
  };

  const handleParentHeaderPointerDown = () => {
    if (!onTriggerParentGate) return;
    parentLongPressTriggeredRef.current = false;
    clearParentLongPress();
    parentLongPressTimerRef.current = setTimeout(() => {
      parentLongPressTriggeredRef.current = true;
      parentTapCountRef.current = 0;
      if (parentTapResetTimerRef.current) {
        clearTimeout(parentTapResetTimerRef.current);
        parentTapResetTimerRef.current = null;
      }
      onTriggerParentGate();
    }, 2000);
  };

  const handleParentHeaderClick = () => {
    if (!onTriggerParentGate) return;
    if (parentLongPressTriggeredRef.current) {
      parentLongPressTriggeredRef.current = false;
      return;
    }
    parentTapCountRef.current += 1;
    if (parentTapResetTimerRef.current) {
      clearTimeout(parentTapResetTimerRef.current);
    }
    if (parentTapCountRef.current >= 5) {
      parentTapCountRef.current = 0;
      parentTapResetTimerRef.current = null;
      onTriggerParentGate();
      return;
    }
    parentTapResetTimerRef.current = setTimeout(() => {
      parentTapCountRef.current = 0;
      parentTapResetTimerRef.current = null;
    }, 2500);
  };

  const refreshProgress = (subj: Subject = selectedSubject) => {
    setProgressStats(getSubjectProgress(subj));
  };

  const textToImage = (text: string): string => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFBEB';
      ctx.fillRect(0, 0, 400, 400);
      ctx.fillStyle = '#7C3AED';
      ctx.font = 'bold 56px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (text.length > 6) {
        ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
      } else if (text.length > 3) {
        ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
      }
      const displayStr = text.length > 10 ? text.slice(0, 9) + '…' : text;
      ctx.fillText(displayStr, 200, 200);
    }
    return canvas.toDataURL();
  };

  useEffect(() => {
    refreshProgress('mixed');
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed) && parsed.length > 0 && parsed[0].topic) {
          setProblems(parsed);
          const lastIndex = parsed.findIndex((p: MathProblem) => p.status === 'current');
          setCurrentIndex(lastIndex === -1 ? 0 : lastIndex);
        }
      } catch {
        localStorage.removeItem(CACHE_KEY);
      }
    }
  }, []);

  // 從精靈島開啟時支援 ?subject=chinese|math|life|english|logic|minnan|mixed 直達該科考試；
  // 無參數或參數不合法時維持首頁。
  useEffect(() => {
    if (urlSubjectHandledRef.current) return;
    urlSubjectHandledRef.current = true;
    try {
      const param = new URLSearchParams(window.location.search).get('subject');
      const valid: Subject[] = ['chinese', 'math', 'life', 'english', 'logic', 'minnan', 'mixed'];
      if (param && valid.includes(param as Subject)) {
        startLocalPractice(param as Subject, true);
      }
    } catch {
      // ignore malformed URL
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refreshProgress(selectedSubject);
  }, [selectedSubject, screen]);

  const saveToCache = (problemsToCache: MathProblem[]) => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(problemsToCache));
  };

  const minnanAudioRef = useRef<HTMLAudioElement | null>(null);
  const speakSeqRef = useRef(0);

  const speak = async (text: string) => {
    if (!text) return;
    // 手動唸其他文字時，讓尚未播完的閩南錄音串接失效，避免重疊
    speakSeqRef.current += 1;
    await speakText(
      text,
      {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      },
      { lang: 'auto' }
    );
  };

  // 閩南真人錄音播放器與朗讀序號：切題／關閉自動朗讀時一併停止，
  // 序號讓「錄音播完接著唸題幹選項」的串接在切題後自動失效。
  const stopAllSpeech = () => {
    speakSeqRef.current += 1;
    stopSpeech();
    if (minnanAudioRef.current) {
      try {
        minnanAudioRef.current.pause();
        minnanAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      minnanAudioRef.current = null;
    }
    setIsSpeaking(false);
  };

  const OPTION_LABELS = ['A', 'B', 'C', 'D'];
  const buildQuestionSpeech = (problem: MathProblem): string => {
    const parts = [problem.question];
    if (problem.type === 'choice' && problem.options?.length) {
      problem.options.forEach((option, i) => {
        parts.push(`選項${OPTION_LABELS[i] || i + 1}，${option}`);
      });
    }
    return parts.join('。');
  };

  // 閩南聽詞題：台語詞本身只播教育部真人錄音、不用 TTS 唸；
  // TTS 只唸去掉台語詞與台羅拼音後的華語題幹，以及純華語選項。
  // 選項本身是台語詞（含台羅）時不唸選項，避免用華語腔唸錯台語。
  const buildMinnanSpeech = (problem: MathProblem): string => {
    const stem = problem.question
      .replace(/聽聽看台語「[^」]*」/g, '聽聽看台語')
      .replace(/（[^）]*[A-Za-z][^）]*）/g, '');
    const parts = [stem];
    const optionsAreMinnan = problem.options?.some(o => /（[^）]*[A-Za-z][^）]*）/.test(o));
    if (problem.type === 'choice' && problem.options?.length && !optionsAreMinnan) {
      problem.options.forEach((option, i) => {
        parts.push(`選項${OPTION_LABELS[i] || i + 1}，${option}`);
      });
    }
    return parts.join('。');
  };

  // 閩南話真人音檔：public/minnan/*.mp3.b64 是教育部原音檔的 base64 文字檔
  // （GitHub snapshot 只能推 UTF-8），播放時解碼回原始 mp3 位元組原樣播放，不轉檔。
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const playMinnanAudio = async (
    audioUrl?: string,
    opts?: { quiet?: boolean }
  ): Promise<void> => {
    if (!audioUrl) return;
    try {
      stopSpeech();
      if (minnanAudioRef.current) {
        try {
          minnanAudioRef.current.pause();
        } catch {
          // ignore
        }
        minnanAudioRef.current = null;
      }
      let objectUrl = audioCacheRef.current.get(audioUrl);
      if (!objectUrl) {
        const res = await fetch(`${audioUrl}.b64`);
        if (!res.ok) throw new Error(`audio ${res.status}`);
        const b64 = (await res.text()).trim();
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
        audioCacheRef.current.set(audioUrl, objectUrl);
      }
      const audio = new Audio(objectUrl);
      minnanAudioRef.current = audio;
      setIsSpeaking(true);
      await new Promise<void>(resolve => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          if (minnanAudioRef.current === audio) minnanAudioRef.current = null;
          setIsSpeaking(false);
          resolve();
        };
        audio.onended = finish;
        audio.onerror = finish;
        audio.onpause = finish;
        audio.play().catch(finish);
      });
    } catch {
      setIsSpeaking(false);
      if (!opts?.quiet) {
        onShowBanner('🔊 台語音檔載入失敗，請再點一次試試看');
      }
    }
  };

  // 每題朗讀：一般科目唸題幹＋選項（中文 zh-TW 慢速、英文片段 en-US）；
  // 閩南聽詞題先播教育部真人錄音，再唸華語題幹與華語選項。
  const speakQuestion = async (problem?: MathProblem) => {
    if (!problem) return;
    const seq = ++speakSeqRef.current;
    if (problem.audioUrl) {
      await playMinnanAudio(problem.audioUrl, { quiet: true });
      if (seq !== speakSeqRef.current) return;
      await speak(buildMinnanSpeech(problem));
    } else {
      await speak(buildQuestionSpeech(problem));
    }
  };

  const toggleAutoRead = () => {
    const next = setAutoReadEnabled(!autoRead);
    setAutoRead(next);
    if (!next) {
      stopAllSpeech();
      onShowBanner('🔇 已關閉自動朗讀，點 🔊 還是可以唸題目喔');
    } else {
      onShowBanner('🔊 已開啟自動朗讀，每題會自動唸題目和選項');
    }
  };

  // 進題自動朗讀（可關、記偏好）：切到新題時先停舊的再唸新題幹＋選項；
  // 回首頁停止朗讀。閩南題自動播真人錄音，不用 TTS 唸台語詞。
  const currentProblemId = problems[currentIndex]?.id;
  useEffect(() => {
    if (screen === 'Practice' && !attemptFeedback) {
      questionShownAtRef.current = Date.now();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, currentIndex, currentProblemId, attemptFeedback]);

  useEffect(() => {
    if (screen === 'Home') {
      stopAllSpeech();
      return;
    }
    if (screen !== 'Practice' || loading || !autoRead) return;
    const problem = problems[currentIndex];
    if (problem) {
      speakQuestion(problem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, currentIndex, currentProblemId, autoRead, loading]);

  const startLocalPractice = (subject: Subject = selectedSubject, forceNew = false) => {
    stopAllSpeech();
    setSelectedSubject(subject);

    if (!forceNew && problems.length > 0 && (subject === 'mixed' || problems[0].subject === subject)) {
      const activeIdx = problems.findIndex(p => p.status === 'current');
      if (activeIdx !== -1) {
        setCurrentIndex(activeIdx);
        setFeedback(problems[activeIdx].question);
        setScreen('Practice');
        return;
      }
    }

    roundStartedAtRef.current = Date.now();
    setAttemptFeedback(null);
    setRoundSummary(null);
    const result = drawLocalProblems({ subject, count: ROUND_TOTAL });
    setProblems(result.problems);
    saveToCache(result.problems);
    setCurrentIndex(0);
    setFeedback(result.problems[0].question);
    setMascotEmotion('idle');
    refreshProgress(subject);
    if (result.cycleReset && result.resetNotice) {
      onShowBanner(result.resetNotice);
    }
    setScreen('Practice');
  };

  const handleSummonAiPractice = async (subject: Subject = selectedSubject) => {
    stopAllSpeech();
    setSelectedSubject(subject);
    setLoading(true);
    setMascotEmotion('thinking');
    setFeedback('露娜老師正在施展魔法，為雨晨量身打造 108 課綱新題目... ✨');
    try {
      roundStartedAtRef.current = Date.now();
      setAttemptFeedback(null);
      setRoundSummary(null);
      const result = await summonAiProblems({ subject, count: ROUND_TOTAL });
      setProblems(result.problems);
      saveToCache(result.problems);
      setCurrentIndex(0);
      setFeedback(result.problems[0].question);
      setMascotEmotion('happy');
      refreshProgress(subject);
      if (result.notice) {
        onShowBanner(result.notice);
      }
      setScreen('Practice');
    } finally {
      setLoading(false);
    }
  };

  // 每題最多嘗試 3 次（第一次＋2 次重試）：給足重試機會自己想出來，
  // 又避免無限亂猜到挫折；第 3 次還沒對就溫和公布答案＋解析再前進。
  const MAX_ATTEMPTS = 3;

  const handleSelectOption = (optionText: string) => {
    if (attemptFeedback || loading) return;
    const problem = problems[currentIndex];
    if (!problem || problem.type !== 'choice') return;
    if (problem.wrongChoices?.includes(optionText)) return;
    // 答題當下先停題目朗讀／閩南錄音，回饋語音才不會重疊
    stopAllSpeech();

    const isCorrect = String(optionText).trim() === String(problem.answer).trim();
    const attemptCount = (problem.attemptCount ?? 0) + 1;
    const isFirstAttempt = attemptCount === 1;
    const updated = [...problems];
    const current = { ...problem, attemptCount };
    if (isFirstAttempt) {
      current.firstChoice = optionText;
      current.firstCorrect = isCorrect;
      current.userChoice = optionText;
      current.userImage = textToImage(optionText);
      // 難度自適應只看第一次作答；答太快（疑似亂猜）不計入升降難。
      const { state: nextAdaptive, counted } = recordFirstAttempt(loadAdaptiveState(), {
        subject: problem.subject,
        correct: isCorrect,
        responseMs: Date.now() - questionShownAtRef.current,
      });
      if (counted) saveAdaptiveState(nextAdaptive);
    }

    if (isCorrect) {
      current.retryCorrect = !isFirstAttempt;
      updated[currentIndex] = current;
      setProblems(updated);
      saveToCache(updated);
      setMascotEmotion('happy');
      if (isFirstAttempt) {
        const praise = praiseForCorrect(problem);
        playFeedbackSound('correct');
        setAttemptFeedback({ kind: 'correct', title: '🎉 答對了！', message: praise });
        if (autoRead) speak(praise);
      } else {
        const praise = praiseForRetryCorrect(problem);
        playFeedbackSound('retryCorrect');
        setAttemptFeedback({ kind: 'retryCorrect', title: '💪 你想出來了！', message: praise });
        if (autoRead) speak(praise);
      }
      return;
    }

    // 答錯：不扣分、不羞辱，灰掉選錯的選項，給關鍵字提示再試一次。
    current.wrongChoices = [...(problem.wrongChoices ?? []), optionText];
    updated[currentIndex] = current;
    setProblems(updated);
    saveToCache(updated);
    setMascotEmotion('thinking');
    if (attemptCount >= MAX_ATTEMPTS) {
      const message = `答案是「${problem.answer}」。${problem.explanation || ''}`;
      setAttemptFeedback({
        kind: 'revealed',
        title: '🌱 我們一起看答案',
        message,
      });
      if (autoRead) speak(`答案是${problem.answer}。下次你一定可以！`);
    } else {
      const hint = hintForWrong(problem, attemptCount);
      playFeedbackSound('hint');
      setAttemptFeedback({ kind: 'hint', title: '💡 差一點點', message: hint });
      if (autoRead) speak(hint);
    }
  };

  // 回饋看完後前進：下一題依最新自適應難度從剩餘題目挑最接近目標級別的，
  // 到期錯題重出仍優先（排在一般題之前，不被難度排序擠掉）。
  const advanceToNext = () => {
    stopAllSpeech();
    setAttemptFeedback(null);
    const updated = [...problems];
    updated[currentIndex] = { ...updated[currentIndex], status: 'pending' };

    if (currentIndex >= ROUND_TOTAL - 1) {
      setProblems(updated);
      saveToCache(updated);
      handleSubmitAll(updated);
      return;
    }

    const remaining = updated.slice(currentIndex + 1);
    const dueWrong = remaining.filter(p => p.isDueWrongReview);
    const normal = remaining.filter(p => !p.isDueWrongReview);
    const reordered = [
      ...dueWrong,
      ...sortByDifficultyProximity(normal, loadAdaptiveState()),
    ].map((p, i) => ({ ...p, status: (i === 0 ? 'current' : 'pending') as MathProblem['status'] }));
    const nextProblems = [...updated.slice(0, currentIndex + 1), ...reordered];
    setProblems(nextProblems);
    saveToCache(nextProblems);
    setCurrentIndex(currentIndex + 1);
    setFeedback(nextProblems[currentIndex + 1].question);
    setMascotEmotion('idle');
    drawingBoardRef.current?.clear();
  };

  const handleNextProblem = (imageData: string, userChoice?: string) => {
    // 手寫題（無選項可即時判定）維持舊流程：作答後直接下一題、批改頁結算。
    stopAllSpeech();
    const updated = [...problems];
    updated[currentIndex].userImage = imageData;
    updated[currentIndex].userChoice = userChoice;
    updated[currentIndex].status = 'pending';
    setProblems(updated);
    saveToCache(updated);
    if (currentIndex < ROUND_TOTAL - 1) {
      const nextIdx = currentIndex + 1;
      updated[nextIdx].status = 'current';
      setProblems([...updated]);
      saveToCache(updated);
      setCurrentIndex(nextIdx);
      setFeedback(updated[nextIdx].question);
      drawingBoardRef.current?.clear();
    } else {
      handleSubmitAll(updated);
    }
  };

  const handleSubmitAll = async (currentProblems: MathProblem[]) => {
    setLoading(true);
    setMascotEmotion('thinking');
    setFeedback('正在把作業交給露娜老師批改中... ✨');
    try {
      const results = await checkBatchAnswers(currentProblems);
      const graded = currentProblems.map((p, idx) => {
        const res = results.find(r => r.qIndex === idx);
        return {
          ...p,
          status: (res?.isCorrect ? 'correct' : 'incorrect') as MathProblem['status'],
          aiFeedback: res?.feedback || p.explanation || (res?.isCorrect ? '太棒了！' : '加油喔！'),
        };
      });
      setProblems(graded);
      saveToCache(graded);
      // 計分看第一次作答（誠實分數）；手寫題沒有第一次判定時以批改結果為準。
      const isFirstRight = (p: MathProblem) =>
        p.firstCorrect ?? p.status === 'correct';
      const totalRight = graded.filter(isFirstRight).length;
      const retryRight = graded.filter(p => p.retryCorrect).length;
      setCorrectCount(totalRight);

      // 獎勵規則不變：每題上限 15 枚星星幣 + 20 點精靈經驗，只給一次。
      // 第一次答對、重試答對、批改頁訂正答對都算「這一題的 15 幣」，
      // 重試不會多給、也不能重複刷（與舊制訂正補給總額相同，只是提前給）。
      const eventuallyRight = graded.filter(
        p => isFirstRight(p) || p.retryCorrect
      ).length;
      const earnedCoins = eventuallyRight * 15;
      const earnedPetExp = eventuallyRight * 20;
      setLastEarnedCoins(earnedCoins);

      // 錯題本記第一次答錯的題（重試答對也記，間隔重出再鞏固一次）；
      // correctIds 只放第一次答對，重試答對不會把錯題從本子裡消掉。
      const wrongItems = graded
        .filter(p => !isFirstRight(p))
        .map(p => ({
          questionId: p.id,
          subject: p.subject,
          topic: p.topic,
          question: p.question,
          answer: String(p.answer),
          wrongChoice: p.firstChoice ?? p.userChoice,
        }));

      onCompleteRound({
        earnedCoins,
        earnedPetExp,
        wrongItems,
        correctIds: graded.filter(isFirstRight).map(p => p.id),
      });

      // 通知精靈島本輪考試完成（同一輪只產生一個 eventId，重送沿用同 id）。
      postExamComplete({
        roundSignature: [
          selectedSubject,
          roundStartedAtRef.current,
          ...graded.map(p => `${p.id}:${p.firstChoice ?? p.userChoice ?? ''}`),
        ].join('|'),
        subject: selectedSubject,
        correctCount: totalRight,
        total: graded.length,
      });

      // 進步總結：讀上一輪同科目紀錄比較，沒有上次就只講今天；不新增獎勵。
      const adaptiveBeforeSummary = loadAdaptiveState();
      const summary = buildRoundSummary(adaptiveBeforeSummary, {
        subject: selectedSubject,
        firstCorrect: totalRight,
        retryCorrect: retryRight,
        total: graded.length,
        topicsLearned: graded
          .filter(p => isFirstRight(p) || p.retryCorrect)
          .map(p => p.topic),
      });
      saveAdaptiveState(recordRoundSummary(adaptiveBeforeSummary, summary.record));
      setRoundSummary(summary);

      if (earnedCoins > 0) {
        onShowBanner(
          retryRight > 0
            ? `🎉 第一次答對 ${totalRight} 題、重試答對 ${retryRight} 題！獲得 +${earnedCoins} 學院星星幣 ✨`
            : `🎉 答對 ${totalRight} 題！獲得 +${earnedCoins} 學院星星幣 ✨`
        );
      }

      setScreen('Review');
      setMascotEmotion(totalRight === ROUND_TOTAL ? 'happy' : 'idle');
    } finally {
      setLoading(false);
    }
  };

  const handleCorrection = async (imageData: string, chosenOption?: string) => {
    if (correctionMode === null) return;
    setMascotEmotion('thinking');
    const targetProblem = problems[correctionMode];
    const isCorrect = await checkSingleAnswer(imageData, targetProblem.answer, chosenOption);
    if (isCorrect) {
      const updated = [...problems];
      updated[correctionMode].status = 'correct';
      updated[correctionMode].userChoice = chosenOption;
      updated[correctionMode].userImage = imageData;
      updated[correctionMode].aiFeedback = `✨ 訂正成功！${targetProblem.explanation}`;
      setProblems(updated);
      saveToCache(updated);
      setCorrectCount(updated.filter(p => p.status === 'correct').length);
      setCorrectionMode(null);
      setMascotEmotion('happy');

      setLastEarnedCoins(prev => prev + 15);
      onCorrectMistake({
        questionId: targetProblem.id,
        earnedCoins: 15,
        earnedPetExp: 20,
      });
      onShowBanner('✨ 訂正成功！額外補給 +15 學院星星幣！');
    } else {
      setMascotEmotion('wrong');
      onShowBanner('💡 差一點點喔！再仔細想想看～');
    }
  };

  const resetGame = () => {
    stopAllSpeech();
    localStorage.removeItem(CACHE_KEY);
    setProblems([]);
    setCurrentIndex(0);
    setFeedback('');
    setScreen('Home');
    setMascotEmotion('idle');
  };

  // 科目卡重排：三主科（國語文/數學/生活探索）在前，
  // 英文體驗/邏輯思考/閩南話為補充，綜合挑戰保留在最後。
  const subjectCards: {
    id: Subject;
    label: string;
    desc: string;
    accentText: string;
  }[] = [
    {
      id: 'chinese',
      label: '國語文魔法屋',
      desc: '翰林二下四單元 · 識字造詞 · 造句標點 · 閱讀',
      accentText: 'text-rose-700',
    },
    {
      id: 'math',
      label: '數學星盤館',
      desc: '翰林二下十單元 · 乘法 · 重量 · 年月日 · 分數',
      accentText: 'text-sky-700',
    },
    {
      id: 'life',
      label: '生活探索園',
      desc: '種子植物 · 動物 · 季節天氣 · 社區與藝術',
      accentText: 'text-lime-700',
    },
    {
      id: 'english',
      label: '英文體驗森林',
      desc: 'Phonics 發音 · 生活單字 · 基礎問答句型',
      accentText: 'text-amber-700',
    },
    {
      id: 'logic',
      label: '邏輯思考水晶塔',
      desc: '數列找規律 · 圖形推理 · 順序與常識',
      accentText: 'text-emerald-700',
    },
    {
      id: 'minnan',
      label: '閩南話聲音屋',
      desc: '聽真人唸台語 · 家人問候 · 生活詞彙',
      accentText: 'text-teal-700',
    },
    {
      id: 'mixed',
      label: '綜合魔法挑戰',
      desc: '六科隨機特訓 · 每一輪抽 5 題',
      accentText: 'text-purple-700',
    },
  ];

  // ==================== 1. 首頁 (Home) ====================
  if (screen === 'Home') {
    return (
      <div className="z-10 w-full max-w-4xl mx-auto flex flex-col items-center space-y-3.5">
        {/* 精簡版 3D 卡通頂部標題區 + 學院獎金(星星幣) + 輕量角色&精靈入口 */}
        <header className="w-full flex flex-col items-center text-center space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="toy-badge-3d inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-pink-600 font-black text-xs">
              <Award size={14} className="text-amber-500 shrink-0" />
              <span>台灣 108 課綱 · 小二題庫</span>
            </div>

            <button
              type="button"
              onClick={onOpenCharacterModal}
              className="toy-badge-3d inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-amber-800 font-black text-xs cursor-pointer hover:scale-105 transition-transform"
              title="學院獎金可用於購買精靈島裝飾與服飾"
            >
              <Coins size={14} className="text-amber-500 shrink-0" />
              <span className="tabular-nums">學院獎金：{coins} 幣</span>
            </button>

            <button
              type="button"
              onClick={onOpenCharacterModal}
              className="toy-card-3d inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sky-800 font-black text-xs cursor-pointer hover:scale-105 transition-transform"
              title="開啟我的角色換裝與隨行精靈設定"
            >
              <span>{OUTFIT_EMOJI_MAP[playerProfile.outfit]}</span>
              <span>{playerProfile.name}</span>
              <span className="text-slate-300">·</span>
              <span>{PET_EMOJI_MAP[companionPet.species]}</span>
              <span>
                {companionPet.name} (Lv.{companionPet.level} {companionPet.stageTitle})
              </span>
              <Shirt size={13} className="text-pink-500 ml-0.5" />
            </button>
          </div>

          <div
            onClick={handleParentHeaderClick}
            onPointerDown={handleParentHeaderPointerDown}
            onPointerUp={clearParentLongPress}
            onPointerLeave={clearParentLongPress}
            onPointerCancel={clearParentLongPress}
            onContextMenu={e => e.preventDefault()}
            className="flex items-center justify-center gap-3 pt-0.5 select-none touch-manipulation"
          >
            <Mascot emotion={mascotEmotion} className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
            <div className="text-left">
              <h1 className="toy-title-3d text-3xl sm:text-4xl font-black tracking-wide leading-tight">
                雨晨魔法教室
              </h1>
              <p className="text-purple-700 font-black text-xs sm:text-sm mt-0.5">
                點選科目卡片直接挑戰，賺取精靈島星星幣，抽卡去精靈島獎勵櫃台！🧚‍♀️
              </p>
            </div>
          </div>
        </header>

        {/* 2. 3D 厚底按壓科目卡片網格（第一眼即可看到至少 4 張完整科目卡片，文字完整顯示不截斷） */}
        <section className="w-full" aria-label="選擇修煉科目">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {subjectCards.map((card, index) => {
              const isSelected = selectedSubject === card.id;
              const isLastCard = index === subjectCards.length - 1;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => startLocalPractice(card.id, true)}
                  className={`
                    ${isSelected ? 'toy-card-3d-active' : 'toy-card-3d'}
                    ${isLastCard ? 'col-span-2 lg:col-span-3 max-w-md lg:max-w-none mx-auto w-full' : 'w-full'}
                    rounded-[1.75rem] p-3.5 sm:p-4 flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-2.5 sm:gap-3.5 cursor-pointer select-none focus:outline-none
                  `}
                >
                  <Subject3DIcon subject={card.id} />

                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                      <span
                        className={`font-black text-base sm:text-lg leading-snug ${
                          isSelected ? 'text-amber-900' : card.accentText
                        }`}
                      >
                        {card.label}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-black bg-pink-100 text-pink-600">
                        點我挑戰 ▶
                      </span>
                    </div>
                    <p
                      className={`text-xs sm:text-sm font-bold leading-relaxed mt-1 break-words ${
                        isSelected ? 'text-amber-800' : 'text-slate-600'
                      }`}
                    >
                      {card.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. 本輪防重複修煉進度條 & 錯題紀錄摘要 */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div className="toy-badge-3d rounded-2xl px-4 py-2 inline-flex items-center gap-2">
            <Gem size={17} className="text-purple-600 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-slate-700">
              本輪修煉進度（防重複題庫）：已挑戰{' '}
              <span className="text-pink-600 text-base font-black tabular-nums">
                {progressStats.answered}
              </span>{' '}
              / <span className="tabular-nums">{progressStats.total}</span> 題
            </span>
          </div>

          {wrongQuestionsCount > 0 && (
            <div className="toy-badge-3d rounded-2xl px-3.5 py-2 inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-rose-600">
              <span>📖 待複習錯題本：{wrongQuestionsCount} 題</span>
            </div>
          )}
        </div>

        {/* 4. 雙軌出題 3D 厚底玩具大按鈕區 */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-1">
          <button
            type="button"
            onClick={() => startLocalPractice(selectedSubject, true)}
            disabled={loading}
            className="toy-btn-primary text-white px-5 py-4 rounded-[2rem] flex items-center justify-center gap-3.5 disabled:opacity-50 cursor-pointer select-none"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/25 border-2 border-white/60 flex items-center justify-center shrink-0 shadow-inner">
              <Sparkles size={28} />
            </div>
            <div className="text-left">
              <span className="font-black text-xl sm:text-2xl block leading-tight">開始魔法冒險</span>
              <span className="font-bold text-white/95 text-xs sm:text-sm block mt-0.5">
                108 課綱題庫 · 隨機抽 5 題（零延遲）
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSummonAiPractice(selectedSubject)}
            disabled={loading}
            className="toy-btn-amber text-white px-5 py-4 rounded-[2rem] flex items-center justify-center gap-3.5 disabled:opacity-50 cursor-pointer select-none"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/25 border-2 border-white/60 flex items-center justify-center shrink-0 shadow-inner">
              <Wand2 size={28} />
            </div>
            <div className="text-left">
              <span className="font-black text-xl sm:text-2xl block leading-tight">
                ✨ 召喚 AI 魔法新題
              </span>
              <span className="font-bold text-white/95 text-xs sm:text-sm block mt-0.5">
                露娜老師即時施法出 5 題新題
              </span>
            </div>
          </button>
        </div>

        {problems.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => startLocalPractice(selectedSubject, false)}
              className="toy-card-3d text-purple-700 px-5 py-2.5 rounded-full font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              繼續上次未完成的第 {currentIndex + 1} 題
            </button>
            <button
              type="button"
              onClick={resetGame}
              className="text-slate-500 hover:text-slate-700 underline font-bold text-sm flex items-center gap-1.5 cursor-pointer py-2"
            >
              <RefreshCw size={15} /> 放棄目前回合
            </button>
          </div>
        )}

        {loading && (
          <div className="fixed inset-0 bg-white/85 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center">
            <Mascot emotion="thinking" className="w-24 h-24 mb-3" />
            <Loader2 className="animate-spin text-pink-500 mb-3" size={44} />
            <p className="text-xl sm:text-2xl font-black text-pink-600">
              {feedback || '正在召喚魔法題目...'}
            </p>
          </div>
        )}
      </div>
    );
  }

  // ==================== 2. 批改與訂正頁 (Review) ====================
  if (screen === 'Review') {
    return (
      <div className="w-full max-w-4xl mx-auto flex flex-col space-y-4">
        {correctCount === ROUND_TOTAL && <Confetti />}

        <div className="flex flex-wrap justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <Mascot
              emotion={correctCount === ROUND_TOTAL ? 'happy' : 'idle'}
              className="w-14 h-14 shrink-0"
            />
            <div>
              <h2 className="toy-title-3d text-2xl sm:text-3xl font-black flex items-center gap-2">
                <ClipboardCheck size={30} className="text-pink-600" /> 魔法批改完成！
              </h2>
              <p className="text-xs sm:text-sm font-black text-purple-700">
                本回獲得 +{lastEarnedCoins} 星星幣（隨行精靈 {companionPet.name} Lv.{companionPet.level}）✨
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="toy-badge-3d px-4 py-2 rounded-full font-black text-base sm:text-lg text-pink-600 tabular-nums">
              得分：{correctCount * 20} 分
            </div>
            <button
              type="button"
              onClick={onOpenJewelryBox}
              className="toy-btn-amber text-white px-4 py-2 rounded-full font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Gift size={16} /> 去首飾盒看收藏
            </button>
          </div>
        </div>

        {roundSummary && (
          <div className="toy-card-3d rounded-3xl p-4 sm:p-5 border-amber-300 bg-amber-50/60">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-xl sm:text-2xl font-black text-amber-800 leading-snug">
                {roundSummary.headline}
              </h3>
              <button
                type="button"
                onClick={() =>
                  speak(
                    `${roundSummary.headline.replace(/[🌟💪🌱]/g, '')}。${roundSummary.lines.join('。')}`
                  )
                }
                className="p-2 rounded-full bg-white text-amber-600 shadow-sm hover:scale-110 transition-transform cursor-pointer shrink-0"
                title="朗讀進步總結"
                aria-label="朗讀進步總結"
              >
                <Volume2 size={20} />
              </button>
            </div>
            <ul className="mt-2 space-y-1.5">
              {roundSummary.lines.map((line, i) => (
                <li
                  key={i}
                  className="text-base sm:text-lg font-black text-slate-700 leading-relaxed"
                >
                  ⭐ {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-3.5">
          {problems.map((p, idx) => {
            const badgeStyle = SUBJECT_BADGE_STYLES[p.subject] || SUBJECT_BADGE_STYLES.math;
            return (
              <div
                key={p.id || idx}
                className={`toy-card-3d rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center ${
                  p.status === 'correct' || p.retryCorrect ? 'border-emerald-300' : 'border-rose-300'
                }`}
              >
                <div className="w-14 h-14 bg-amber-50 rounded-2xl overflow-hidden border-2 border-purple-200 flex-shrink-0 flex items-center justify-center shadow-inner">
                  {p.userImage ? (
                    <img src={p.userImage} alt="作答紀錄" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-black text-purple-600 text-center text-xs px-1">
                      {p.userChoice}
                    </span>
                  )}
                </div>
                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-black border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
                    >
                      {getTopicBadgeLabel(p)}
                    </span>
                    {p.isAiGenerated && (
                      <span className="bg-amber-100 text-amber-700 border border-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                        ✨ AI 魔法題
                      </span>
                    )}
                    {p.retryCorrect && (
                      <span className="bg-emerald-100 text-emerald-700 border border-emerald-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                        💪 重試答對了，沒有放棄！
                      </span>
                    )}
                    {p.userChoice && (
                      <span className="text-xs font-bold text-slate-500">
                        {p.retryCorrect ? '第一次選擇' : '雨晨選擇'}：「{p.userChoice}」
                      </span>
                    )}
                  </div>
                  <p className="text-base sm:text-lg font-black text-slate-800 leading-snug break-words">
                    {p.question}
                  </p>
                  <div className="flex items-start gap-2">
                    <p
                      className={`text-sm font-bold leading-relaxed break-words flex-1 ${
                        p.status === 'correct' || p.retryCorrect
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {p.aiFeedback || p.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        speak(
                          (p.aiFeedback || p.explanation || p.question).replace(
                            /（[^）]*[A-Za-z][^）]*）/g,
                            ''
                          )
                        )
                      }
                      className="p-1.5 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-600 transition-colors cursor-pointer shrink-0"
                      title="朗讀溫柔解析"
                      aria-label="朗讀溫柔解析"
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                </div>
                {p.status === 'correct' || p.retryCorrect ? (
                  <div className="flex items-center gap-1.5 text-emerald-600 font-black text-sm shrink-0 self-end sm:self-center">
                    <CheckCircle2 size={32} className="text-emerald-500" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCorrectionMode(idx);
                      setFeedback(p.question);
                    }}
                    className="toy-btn-primary text-white px-5 py-2.5 rounded-2xl text-sm sm:text-base font-black flex-shrink-0 cursor-pointer self-end sm:self-center"
                  >
                    魔法訂正 (+20點/+15幣)
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-3">
          <button
            type="button"
            onClick={() => startLocalPractice(selectedSubject, true)}
            className="toy-btn-primary text-white py-3.5 px-5 rounded-full text-base sm:text-lg font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles size={20} /> 再抽 5 題新挑戰
          </button>
          <button
            type="button"
            onClick={() => handleSummonAiPractice(selectedSubject)}
            className="toy-btn-amber text-white py-3.5 px-5 rounded-full text-base sm:text-lg font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wand2 size={20} /> ✨ 召喚 AI 魔法新題
          </button>
          <button
            type="button"
            onClick={resetGame}
            className="toy-card-3d text-pink-600 py-3.5 px-5 rounded-full text-base sm:text-lg font-black flex items-center justify-center cursor-pointer"
          >
            回到挑戰首頁
          </button>
        </div>

        {correctionMode !== null && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 p-4 sm:p-6 flex flex-col overflow-y-auto">
            <div className="toy-card-3d rounded-[2.5rem] p-5 sm:p-6 flex-1 flex flex-col max-w-4xl w-full mx-auto my-auto">
              <div className="flex justify-between items-center mb-3 gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-lg sm:text-xl font-black text-purple-700 flex items-center gap-2">
                    <AlertCircle /> 魔法訂正時間
                  </h3>
                  <span className="px-3.5 py-1 rounded-full text-xs sm:text-sm font-black bg-purple-100 text-purple-700 border border-purple-300">
                    {getTopicBadgeLabel(problems[correctionMode])}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopAllSpeech();
                    setCorrectionMode(null);
                  }}
                  className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 font-black text-2xl flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="flex items-center justify-center gap-4 mb-5 bg-purple-50/90 p-4 rounded-3xl border-2 border-purple-200">
                <p className="text-lg sm:text-2xl font-black text-center text-slate-800 leading-relaxed break-words">
                  {problems[correctionMode].question}
                </p>
                <button
                  type="button"
                  onClick={() => speakQuestion(problems[correctionMode])}
                  className={`p-3 rounded-full transition-all flex-shrink-0 cursor-pointer ${
                    isSpeaking
                      ? 'bg-purple-200 text-purple-600 animate-pulse'
                      : 'bg-white text-purple-600 shadow-sm hover:scale-110'
                  }`}
                  title="朗讀題目與選項"
                  aria-label="朗讀題目與選項"
                >
                  <Volume2 size={24} />
                </button>
              </div>
              <div className="flex-1">
                {problems[correctionMode]?.type === 'choice' && problems[correctionMode]?.options ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {problems[correctionMode].options.map((option, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleCorrection(textToImage(option), option)}
                        className="toy-option-3d rounded-[1.75rem] flex items-center justify-center p-4 sm:p-5 group cursor-pointer"
                      >
                        <span className="text-lg sm:text-xl font-black text-slate-800 group-hover:text-purple-700 break-words">
                          {option}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <DrawingBoard
                    ref={drawingBoardRef}
                    isChecking={loading}
                    onConfirm={img => handleCorrection(img)}
                    onClear={() => {}}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== 3. 練習作答頁 (Practice) ====================
  const currentProblem = problems[currentIndex];
  const currentBadgeStyle =
    SUBJECT_BADGE_STYLES[currentProblem?.subject || 'math'] || SUBJECT_BADGE_STYLES.math;

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col gap-4 z-10">
      <div className="toy-card-3d rounded-3xl flex flex-wrap items-center justify-between px-4 py-2.5 gap-2">
        <button
          type="button"
          onClick={() => {
            stopAllSpeech();
            setScreen('Home');
          }}
          className="px-3 py-1.5 rounded-2xl bg-slate-100 hover:bg-pink-100 text-slate-700 hover:text-pink-600 flex items-center gap-1 font-black text-sm cursor-pointer transition-colors"
        >
          <ChevronLeft size={20} />
          <span>挑戰首頁</span>
        </button>

        <div
          className={`px-3.5 py-1 rounded-full border-2 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-xs ${currentBadgeStyle.bg} ${currentBadgeStyle.text} ${currentBadgeStyle.border}`}
        >
          <Sparkles size={15} />
          <span>{getTopicBadgeLabel(currentProblem)}</span>
        </div>

        <div className="flex-1 max-w-xs hidden md:block px-2">
          <div className="h-3.5 bg-slate-100 rounded-full overflow-hidden border border-pink-200 p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-pink-400 to-purple-500 transition-all duration-500"
              style={{ width: `${((currentIndex + 1) / ROUND_TOTAL) * 100}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleAutoRead}
            aria-pressed={autoRead}
            className={`px-3.5 py-1.5 rounded-full font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer border-2 transition-colors ${
              autoRead
                ? 'bg-pink-100 border-pink-300 text-pink-700'
                : 'bg-slate-100 border-slate-300 text-slate-500'
            }`}
            title={autoRead ? '關閉自動朗讀' : '開啟自動朗讀'}
          >
            {autoRead ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>自動朗讀：{autoRead ? '開' : '關'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSummonAiPractice(selectedSubject)}
            disabled={loading}
            className="toy-btn-amber text-white px-3.5 py-1.5 rounded-full font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="呼叫 Gemini AI 生成 5 題魔法新題"
          >
            <Wand2 size={15} />
            <span>✨ 召喚 AI 魔法新題</span>
          </button>

          <div className="toy-badge-3d px-3 py-1 rounded-full flex items-center gap-1.5">
            <Gem className="text-amber-500" fill="currentColor" size={16} />
            <span className="font-black text-pink-700 text-xs sm:text-sm tabular-nums">
              {currentIndex + 1} / {ROUND_TOTAL}
            </span>
          </div>
        </div>
      </div>

      {/* 本輪進度星星：⭐ 第一次答對、💪 重試答對、● 還沒答（進步看得見） */}
      <div
        className="flex items-center justify-center gap-2 text-2xl"
        aria-label="本輪答題進度"
      >
        {problems.slice(0, ROUND_TOTAL).map((p, i) => (
          <span key={p.id || i} className={i === currentIndex ? 'scale-125' : ''}>
            {p.firstCorrect ? '⭐' : p.retryCorrect ? '💪' : p.firstChoice ? '🌱' : '⚪'}
          </span>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3.5">
        <Mascot emotion={mascotEmotion} className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0" />
        <div className="w-full flex-1 toy-card-3d rounded-[2rem] p-4 sm:p-6 flex flex-col justify-center gap-2.5">
          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
            <span
              className={`px-3.5 py-0.5 rounded-full text-xs sm:text-sm font-black border ${currentBadgeStyle.bg} ${currentBadgeStyle.text} ${currentBadgeStyle.border}`}
            >
              {getTopicBadgeLabel(currentProblem)}
            </span>
            {currentProblem?.isAiGenerated && (
              <span className="bg-amber-100 text-amber-700 border border-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                ✨ AI 魔法新題
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <p className="flex-1 text-lg sm:text-2xl font-black text-slate-800 text-center sm:text-left leading-relaxed break-words">
              {feedback}
            </p>
            <button
              type="button"
              onClick={() =>
                currentProblem ? speakQuestion(currentProblem) : speak(feedback)
              }
              className={`p-3 rounded-2xl border-2 transition-all flex-shrink-0 cursor-pointer ${
                isSpeaking
                  ? 'bg-pink-100 border-pink-300 text-pink-600 animate-pulse'
                  : 'bg-pink-50 border-pink-200 text-pink-600 hover:scale-105'
              }`}
              title={
                currentProblem?.audioUrl
                  ? '聽真人唸台語，再唸題目與選項'
                  : '朗讀題目與選項'
              }
              aria-label="朗讀題目與選項"
            >
              <Volume2 size={24} />
            </button>
          </div>
          {currentProblem?.audioUrl && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  speakSeqRef.current += 1;
                  playMinnanAudio(currentProblem.audioUrl);
                }}
                className="toy-btn-primary text-white px-4 py-2 rounded-full font-black text-sm flex items-center gap-2 cursor-pointer"
              >
                <Volume2 size={18} /> 聽真人唸台語
              </button>
              <span className="text-[11px] font-bold text-slate-400">
                音檔來源：教育部《臺灣台語常用詞辭典》（CC BY-ND 3.0 TW）
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="toy-card-3d rounded-[2.25rem] p-4 sm:p-6">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="animate-spin text-purple-500" size={56} />
            <p className="text-xl sm:text-2xl font-black text-purple-600">{feedback}</p>
          </div>
        ) : (
          <>
            {currentProblem?.type === 'choice' && currentProblem?.options ? (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                  {currentProblem.options.map((option, i) => {
                    const optionLabels = ['A', 'B', 'C', 'D'];
                    const badgeColors = [
                      'bg-pink-500 text-white',
                      'bg-sky-500 text-white',
                      'bg-amber-500 text-white',
                      'bg-purple-500 text-white',
                    ];
                    const isWrongChoice =
                      currentProblem.wrongChoices?.includes(option) ?? false;
                    return (
                      <button
                        key={i}
                        type="button"
                        disabled={isWrongChoice || !!attemptFeedback}
                        onClick={() => handleSelectOption(option)}
                        className={`toy-option-3d rounded-[1.75rem] flex items-center gap-3.5 px-5 py-4 group text-left select-none ${
                          isWrongChoice
                            ? 'opacity-40 grayscale cursor-not-allowed'
                            : 'cursor-pointer'
                        }`}
                      >
                        <span
                          className={`w-11 h-11 rounded-2xl ${
                            badgeColors[i % 4]
                          } font-black text-xl flex items-center justify-center flex-shrink-0 shadow-sm border-2 border-white`}
                        >
                          {optionLabels[i] || i + 1}
                        </span>
                        <span
                          className={`text-lg sm:text-2xl font-black leading-snug break-words ${
                            isWrongChoice
                              ? 'text-slate-500 line-through'
                              : 'text-slate-800 group-hover:text-purple-700'
                          }`}
                        >
                          {option}
                          {isWrongChoice ? ' ✕' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-center text-slate-500 font-bold text-xs sm:text-sm pt-1">
                  ✨ 答對 +15 枚星星幣；答錯沒關係，有提示可以再試一次 ✨
                </p>
              </div>
            ) : (
              <div className="h-80">
                <DrawingBoard
                  ref={drawingBoardRef}
                  isChecking={loading}
                  onConfirm={img => handleNextProblem(img)}
                  onClear={() => {}}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* 每題即時回饋彈窗：大字短句＋動畫＋音效，雨晨自己按大按鈕前進（掌控感） */}
      {attemptFeedback && (
        <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] z-[90] flex items-center justify-center p-4">
          {attemptFeedback.kind === 'retryCorrect' && <Confetti />}
          <div className="feedback-pop relative toy-card-3d rounded-[2.5rem] px-6 py-7 sm:px-10 sm:py-9 max-w-md w-full text-center overflow-hidden">
            {(attemptFeedback.kind === 'correct' ||
              attemptFeedback.kind === 'retryCorrect') && (
              <StarBurst big={attemptFeedback.kind === 'retryCorrect'} />
            )}
            <div className="relative">
              <div className="flex justify-center mb-2">
                <Mascot
                  emotion={
                    attemptFeedback.kind === 'hint' || attemptFeedback.kind === 'revealed'
                      ? 'thinking'
                      : 'happy'
                  }
                  className="w-24 h-24"
                />
              </div>
              <h3
                className={`font-black leading-tight ${
                  attemptFeedback.kind === 'retryCorrect'
                    ? 'text-4xl sm:text-5xl text-emerald-600'
                    : attemptFeedback.kind === 'correct'
                      ? 'text-4xl sm:text-5xl text-pink-600'
                      : 'text-3xl sm:text-4xl text-purple-700'
                }`}
              >
                {attemptFeedback.title}
              </h3>
              <p className="mt-3 text-xl sm:text-2xl font-black text-slate-800 leading-relaxed break-words">
                {attemptFeedback.message}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (attemptFeedback.kind === 'hint') {
                    stopAllSpeech();
                    setAttemptFeedback(null);
                    setMascotEmotion('idle');
                    questionShownAtRef.current = Date.now();
                  } else {
                    advanceToNext();
                  }
                }}
                className="toy-btn-primary mt-6 text-white px-10 py-4 rounded-full text-2xl font-black cursor-pointer select-none"
              >
                {attemptFeedback.kind === 'hint'
                  ? '再想一次 💡'
                  : currentIndex >= ROUND_TOTAL - 1
                    ? '看批改結果 🏁'
                    : '下一題 ▶'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassroomQuizEngine;
