import React, { useState, useEffect, useRef } from 'react';
import { AppScreen, MathProblem, Subject } from './types';
import { 
  drawLocalProblems, 
  summonAiProblems, 
  checkBatchAnswers, 
  checkSingleAnswer, 
  textToSpeech,
  getSubjectProgress
} from './services/geminiService';
import { SUBJECT_NAMES } from './src/data/grade2Questions';
import DrawingBoard, { DrawingBoardHandle } from './components/DrawingBoard';
import Mascot from './components/Mascot';
import { 
  ChevronLeft, Sparkles, Star, Languages, Puzzle,
  Gem, BookOpen, Calculator, Moon, ClipboardCheck, CheckCircle2, AlertCircle, Loader2, RefreshCw, Volume2, Wand2, Award
} from 'lucide-react';

const Confetti: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none z-[100] overflow-hidden">
    {[...Array(40)].map((_, i) => (
      <div key={i} className="absolute animate-bounce" style={{ left: `${Math.random() * 100}%`, top: `-10%`, animation: `confetti-fall ${2 + Math.random() * 3}s linear forwards`, animationDelay: `${Math.random() * 1.5}s` }}>
        <div className="w-4 h-4 rounded-sm rotate-45" style={{ backgroundColor: ['#F472B6', '#60A5FA', '#FBBF24', '#A78BFA', '#34D399'][i % 5] }} />
      </div>
    ))}
    <style>{`@keyframes confetti-fall { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(110vh) rotate(720deg); opacity: 0; } }`}</style>
  </div>
);

const MagicBackground: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden opacity-30">
    <div className="absolute top-[10%] left-[5%] text-pink-400 animate-slow-bounce"><Sparkles size={40} /></div>
    <div className="absolute top-[20%] right-[10%] text-yellow-400 animate-pulse"><Star size={50} fill="currentColor" /></div>
    <div className="absolute bottom-[15%] left-[10%] text-purple-400 animate-slow-bounce" style={{ animationDelay: '1s' }}><Moon size={45} fill="currentColor" /></div>
    <div className="absolute bottom-[25%] right-[15%] text-sky-400 animate-pulse" style={{ animationDelay: '0.5s' }}><Sparkles size={35} /></div>
  </div>
);

const CACHE_KEY = 'magic_classroom_problems_v2';

const SUBJECT_BADGE_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  chinese: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-300', label: '國語' },
  math: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300', label: '數學' },
  english: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', label: '英文' },
  logic: { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300', label: '邏輯' },
};

const getTopicBadgeLabel = (problem?: MathProblem): string => {
  if (!problem) return '魔法修煉';
  const subjName = SUBJECT_NAMES[problem.subject as keyof typeof SUBJECT_NAMES] || '綜合';
  const topic = problem.topic || '基礎觀念';
  return `${subjName} · ${topic}`;
};

const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('Home');
  const [selectedSubject, setSelectedSubject] = useState<Subject>('mixed');
  const [problems, setProblems] = useState<MathProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<string>('');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [mascotEmotion, setMascotEmotion] = useState<'idle' | 'happy' | 'thinking' | 'wrong'>('idle');
  const [correctionMode, setCorrectionMode] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [progressStats, setProgressStats] = useState<{ answered: number; total: number }>({ answered: 0, total: 100 });
  
  const drawingBoardRef = useRef<DrawingBoardHandle>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ROUND_TOTAL = 5;

  const refreshProgress = (subj: Subject = selectedSubject) => {
    setProgressStats(getSubjectProgress(subj));
  };

  // 輔助函數：將選擇題的文字轉成圖片，以便在批改頁面顯示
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

  // 檢查是否有緩存題目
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
      } catch (e) {
        localStorage.removeItem(CACHE_KEY);
      }
    }
  }, []);

  useEffect(() => {
    refreshProgress(selectedSubject);
  }, [selectedSubject, screen]);

  const saveToCache = (problemsToCache: MathProblem[]) => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(problemsToCache));
  };

  const showTemporaryBanner = (msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => {
      setBannerNotice(prev => (prev === msg ? null : prev));
    }, 5500);
  };

  const speak = async (text: string) => {
    if (!text) return;
    setIsSpeaking(true);
    try {
      const audioUrl = await textToSpeech(text);
      if (audioUrl) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }

        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        
        audio.onended = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(audioUrl);
        };
        
        audio.onerror = () => {
          setIsSpeaking(false);
          URL.revokeObjectURL(audioUrl);
        };

        await audio.play();
      } else {
        setIsSpeaking(false);
      }
    } catch (err) {
      console.error('Speech error:', err);
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    if (feedback && screen === 'Practice') {
      speak(feedback);
    }
  }, [feedback, screen]);

  // 軌道一：從本地 108 課綱題庫零延遲抽 5 題
  const startLocalPractice = (subject: Subject = selectedSubject, forceNew = false) => {
    if (!forceNew && problems.length > 0 && (subject === 'mixed' || problems[0].subject === subject)) {
      const activeIdx = problems.findIndex(p => p.status === 'current');
      if (activeIdx !== -1) {
        setCurrentIndex(activeIdx);
        setFeedback(problems[activeIdx].question);
        setScreen('Practice');
        return;
      }
    }

    const result = drawLocalProblems({ subject, count: ROUND_TOTAL });
    setProblems(result.problems);
    saveToCache(result.problems);
    setCurrentIndex(0);
    setFeedback(result.problems[0].question);
    setMascotEmotion('idle');
    refreshProgress(subject);
    if (result.cycleReset && result.resetNotice) {
      showTemporaryBanner(result.resetNotice);
    }
    setScreen('Practice');
  };

  // 軌道二：點擊「✨ 召喚 AI 魔法新題」，呼叫 Gemini API 生成 5 題新題目，失敗自動平滑切換回本地題庫
  const handleSummonAiPractice = async (subject: Subject = selectedSubject) => {
    setLoading(true);
    setMascotEmotion('thinking');
    setFeedback('露娜老師正在施展魔法，為雨晨量身打造 108 課綱新題目... ✨');
    try {
      const result = await summonAiProblems({ subject, count: ROUND_TOTAL });
      setProblems(result.problems);
      saveToCache(result.problems);
      setCurrentIndex(0);
      setFeedback(result.problems[0].question);
      setMascotEmotion('happy');
      refreshProgress(subject);
      if (result.notice) {
        showTemporaryBanner(result.notice);
      }
      setScreen('Practice');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (optionText: string) => {
    const imgData = textToImage(optionText);
    handleNextProblem(imgData, optionText);
  };

  const handleNextProblem = (imageData: string, userChoice?: string) => {
    const updated = [...problems];
    updated[currentIndex].userImage = imageData;
    updated[currentIndex].userChoice = userChoice;
    updated[currentIndex].status = 'pending';
    
    if (currentIndex < ROUND_TOTAL - 1) {
      const nextIdx = currentIndex + 1;
      updated[nextIdx].status = 'current';
      setProblems(updated);
      saveToCache(updated);
      setCurrentIndex(nextIdx);
      setFeedback(updated[nextIdx].question);
      drawingBoardRef.current?.clear();
    } else {
      setProblems(updated);
      saveToCache(updated);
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
          aiFeedback: res?.feedback || p.explanation || (res?.isCorrect ? '太棒了！' : '加油喔！')
        };
      });
      setProblems(graded);
      saveToCache(graded);
      const totalRight = graded.filter(p => p.status === 'correct').length;
      setCorrectCount(totalRight);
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
    } else {
      setMascotEmotion('wrong');
      showTemporaryBanner('💡 差一點點喔！再仔細想想看～');
    }
  };

  const resetGame = () => {
    localStorage.removeItem(CACHE_KEY);
    setProblems([]);
    setCurrentIndex(0);
    setFeedback('');
    setScreen('Home');
    setMascotEmotion('idle');
  };

  const subjectCards: { id: Subject; label: string; desc: string; icon: React.ReactNode; color: string }[] = [
    { id: 'mixed', label: '綜合魔法挑戰', desc: '國・數・英・邏輯 隨機特訓', icon: <Sparkles size={24} />, color: 'from-pink-400 via-purple-400 to-sky-400' },
    { id: 'chinese', label: '國語魔法屋', desc: '多音字・部首・造句・標點・閱讀', icon: <BookOpen size={24} />, color: 'from-rose-400 to-pink-500' },
    { id: 'math', label: '數學星盤館', desc: '九九乘法・三位數・時鐘・長度・分數', icon: <Calculator size={24} />, color: 'from-sky-400 to-blue-500' },
    { id: 'english', label: '英文精靈森林', desc: 'Phonics 發音・生活單字・基礎問答', icon: <Languages size={24} />, color: 'from-amber-400 to-orange-500' },
    { id: 'logic', label: '邏輯水晶塔', desc: '數列規律・圖形對稱・時間與常識', icon: <Puzzle size={24} />, color: 'from-purple-400 to-indigo-500' },
  ];

  if (screen === 'Home') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-sky-50 flex flex-col p-6 items-center justify-center relative overflow-y-auto">
        <MagicBackground />

        {bannerNotice && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-pink-500 text-white px-6 py-3 rounded-full font-black text-lg shadow-xl border-4 border-white animate-bounce">
            {bannerNotice}
          </div>
        )}

        <div className="z-10 text-center space-y-5 max-w-2xl w-full py-4">
          <div className="inline-flex items-center gap-2 bg-white/90 px-4 py-1.5 rounded-full border-2 border-pink-200 shadow-sm text-pink-600 font-black text-sm">
            <Award size={18} className="text-amber-500" />
            台灣 108 課綱 · 國小二年級（上/下學期）專屬題庫
          </div>

          <Mascot emotion={mascotEmotion} className="mx-auto w-28 h-28" />
          <h1 className="text-4xl md:text-5xl font-black text-pink-600 drop-shadow-sm">雨晨魔法教室</h1>
          <p className="text-purple-500 font-bold text-lg md:text-xl">
            準備好挑戰 5 顆小二魔法晶球了嗎？🧚‍♀️
          </p>

          {/* 科目選擇器（適合小二生平板大按鈕點選） */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-left">
            {subjectCards.map(card => {
              const isSelected = selectedSubject === card.id;
              return (
                <button
                  key={card.id}
                  onClick={() => setSelectedSubject(card.id)}
                  className={`p-3.5 rounded-3xl border-4 transition-all flex flex-col items-center text-center gap-1.5 ${
                    isSelected
                      ? 'bg-white border-pink-400 shadow-lg scale-105 ring-4 ring-pink-200/60'
                      : 'bg-white/70 border-white hover:bg-white hover:border-pink-200 shadow-sm'
                  }`}
                >
                  <div className={`p-2.5 rounded-2xl text-white bg-gradient-to-br ${card.color} shadow-sm`}>
                    {card.icon}
                  </div>
                  <span className="font-black text-base text-slate-700">{card.label}</span>
                  <span className="text-xs font-bold text-slate-400 line-clamp-1">{card.desc}</span>
                </button>
              );
            })}
          </div>

          {/* 修煉進度顯示 */}
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl px-5 py-2.5 border-2 border-purple-100 inline-flex items-center gap-3 shadow-sm">
            <Gem size={20} className="text-purple-500" />
            <span className="text-sm md:text-base font-black text-slate-600">
              本輪修煉進度（防重複題庫）：已挑戰 <span className="text-pink-600 text-lg">{progressStats.answered}</span> / {progressStats.total} 題
            </span>
          </div>

          {/* 雙軌出題大按鈕區 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <button 
              onClick={() => startLocalPractice(selectedSubject, true)} 
              disabled={loading}
              className="bg-gradient-to-r from-pink-400 via-purple-400 to-sky-400 text-white p-6 rounded-[2.5rem] shadow-xl hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 border-4 border-white/60 disabled:opacity-50 group cursor-pointer"
            >
              <div className="p-3.5 bg-white/25 rounded-full group-hover:rotate-12 transition-transform">
                <Sparkles size={36} />
              </div>
              <span className="font-black text-2xl md:text-3xl">開始魔法冒險</span>
              <span className="font-bold text-white/90 text-sm md:text-base">
                108 課綱題庫 · 隨機抽 5 題（零延遲）
              </span>
            </button>

            <button 
              onClick={() => handleSummonAiPractice(selectedSubject)} 
              disabled={loading}
              className="bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400 text-white p-6 rounded-[2.5rem] shadow-xl hover:scale-[1.03] active:scale-95 transition-all flex flex-col items-center justify-center gap-2 border-4 border-white/60 disabled:opacity-50 group cursor-pointer"
            >
              <div className="p-3.5 bg-white/25 rounded-full group-hover:scale-110 transition-transform">
                <Wand2 size={36} />
              </div>
              <span className="font-black text-2xl md:text-3xl">✨ 召喚 AI 魔法新題</span>
              <span className="font-bold text-white/90 text-sm md:text-base">
                露娜老師即時為妳施法出 5 題新題
              </span>
            </button>
          </div>
          
          {problems.length > 0 && (
            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                onClick={() => startLocalPractice(selectedSubject, false)}
                className="text-purple-600 bg-purple-100 hover:bg-purple-200 px-5 py-2 rounded-full font-black text-sm flex items-center gap-2 transition-colors"
              >
                繼續上次未完成的第 {currentIndex + 1} 題
              </button>
              <button onClick={resetGame} className="text-slate-400 hover:text-slate-600 underline font-bold text-sm flex items-center gap-1.5">
                <RefreshCw size={15} /> 放棄目前回合
              </button>
            </div>
          )}
        </div>
        {loading && (
          <div className="fixed inset-0 bg-white/85 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="animate-spin text-pink-500 mb-4" size={56} />
            <p className="text-2xl font-black text-pink-600">{feedback || '正在召喚魔法題目...'}</p>
          </div>
        )}
      </div>
    );
  }

  if (screen === 'Review') {
    return (
      <div className="h-screen bg-pink-50 flex flex-col p-6 relative overflow-hidden">
        <MagicBackground />
        {correctCount === ROUND_TOTAL && <Confetti />}

        {bannerNotice && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-pink-500 text-white px-6 py-3 rounded-full font-black text-lg shadow-xl border-4 border-white">
            {bannerNotice}
          </div>
        )}

        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl md:text-3xl font-black text-pink-600 flex items-center gap-2">
            <ClipboardCheck size={32} /> 魔法批改完成！
          </h2>
          <div className="bg-white px-5 py-2 rounded-full border-4 border-pink-200 font-black text-xl text-pink-500 shadow-sm">
            得分: {correctCount * 20} 分
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-4 pb-24 pr-1">
          {problems.map((p, idx) => {
            const badgeStyle = SUBJECT_BADGE_STYLES[p.subject] || SUBJECT_BADGE_STYLES.math;
            return (
              <div
                key={p.id || idx}
                className={`bg-white rounded-3xl p-5 shadow-md border-4 ${
                  p.status === 'correct' ? 'border-green-200' : 'border-red-200'
                } flex gap-4 items-center`}
              >
                <div className="w-16 h-16 bg-amber-50 rounded-2xl overflow-hidden border-2 border-purple-100 flex-shrink-0 flex items-center justify-center">
                  {p.userImage ? (
                    <img src={p.userImage} alt="作答紀錄" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-black text-purple-600 text-center text-xs px-1">{p.userChoice}</span>
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-black border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
                      {getTopicBadgeLabel(p)}
                    </span>
                    {p.isAiGenerated && (
                      <span className="bg-amber-100 text-amber-700 border border-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                        ✨ AI 魔法題
                      </span>
                    )}
                    {p.userChoice && (
                      <span className="text-xs font-bold text-slate-400">
                        雨晨選擇：「{p.userChoice}」
                      </span>
                    )}
                  </div>
                  <p className="text-base md:text-lg font-black text-slate-800">{p.question}</p>
                  <p className={`text-sm font-bold leading-relaxed ${p.status === 'correct' ? 'text-emerald-600' : 'text-rose-500'}`}>
                    {p.aiFeedback || p.explanation}
                  </p>
                </div>
                {p.status === 'correct' ? (
                  <CheckCircle2 size={36} className="text-emerald-500 flex-shrink-0" />
                ) : (
                  <button
                    onClick={() => {
                      setCorrectionMode(idx);
                      setFeedback(p.question);
                    }}
                    className="bg-rose-400 hover:bg-rose-500 text-white px-5 py-3 rounded-2xl text-base font-black shadow-md active:scale-95 transition-all flex-shrink-0 cursor-pointer"
                  >
                    魔法訂正
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="fixed bottom-5 left-6 right-6 flex flex-wrap sm:flex-nowrap gap-3 z-20">
          <button
            onClick={() => startLocalPractice(selectedSubject, true)}
            className="flex-1 bg-gradient-to-r from-pink-400 to-purple-500 text-white py-4 px-6 rounded-full text-lg md:text-xl font-black shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles size={22} /> 再抽 5 題新挑戰
          </button>
          <button
            onClick={() => handleSummonAiPractice(selectedSubject)}
            className="flex-1 bg-gradient-to-r from-amber-400 to-orange-500 text-white py-4 px-6 rounded-full text-lg md:text-xl font-black shadow-lg hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wand2 size={22} /> ✨ 召喚 AI 魔法新題
          </button>
          <button
            onClick={resetGame}
            className="bg-white border-4 border-pink-200 text-pink-500 py-4 px-6 rounded-full text-lg md:text-xl font-black shadow-lg hover:bg-pink-50 transition-all cursor-pointer"
          >
            回首頁
          </button>
        </div>

        {correctionMode !== null && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 p-6 flex flex-col">
            <div className="bg-white rounded-[3rem] p-6 flex-1 flex flex-col shadow-2xl max-w-4xl w-full mx-auto">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-xl font-black text-purple-600 flex items-center gap-2">
                    <AlertCircle /> 魔法訂正時間
                  </h3>
                  <span className="px-3.5 py-1 rounded-full text-sm font-black bg-purple-100 text-purple-700 border border-purple-300">
                    {getTopicBadgeLabel(problems[correctionMode])}
                  </span>
                </div>
                <button
                  onClick={() => setCorrectionMode(null)}
                  className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 font-black text-2xl flex items-center justify-center hover:bg-slate-200"
                >
                  ×
                </button>
              </div>
              <div className="flex items-center justify-center gap-4 mb-6 bg-purple-50/70 p-4 rounded-3xl border-2 border-purple-100">
                <p className="text-xl md:text-2xl font-black text-center text-slate-700 leading-relaxed">
                  {problems[correctionMode].question}
                </p>
                <button 
                  onClick={() => speak(problems[correctionMode].question)} 
                  disabled={isSpeaking}
                  className={`p-3 rounded-full transition-all flex-shrink-0 ${
                    isSpeaking ? 'bg-purple-200 text-purple-500 animate-pulse' : 'bg-white text-purple-600 shadow-sm hover:scale-110'
                  }`}
                >
                  <Volume2 size={26} />
                </button>
              </div>
              <div className="flex-1">
                {problems[correctionMode]?.type === 'choice' && problems[correctionMode]?.options ? (
                  <div className="h-full flex flex-col gap-4">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {problems[correctionMode].options.map((option, i) => (
                        <button
                          key={i}
                          onClick={() => handleCorrection(textToImage(option), option)}
                          className="bg-white border-4 border-purple-200 rounded-[2rem] shadow-md hover:scale-[1.02] hover:border-purple-400 active:scale-95 transition-all flex items-center justify-center p-5 group cursor-pointer"
                        >
                          <span className="text-xl md:text-2xl font-black text-slate-700 group-hover:text-purple-600">
                            {option}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <DrawingBoard ref={drawingBoardRef} isChecking={loading} onConfirm={(img) => handleCorrection(img)} onClear={() => {}} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const currentProblem = problems[currentIndex];
  const currentBadgeStyle = SUBJECT_BADGE_STYLES[currentProblem?.subject || 'math'] || SUBJECT_BADGE_STYLES.math;

  return (
    <div className="h-screen flex flex-col bg-slate-50 relative overflow-hidden">
      <MagicBackground />

      {bannerNotice && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-pink-500 text-white px-6 py-2.5 rounded-full font-black text-base md:text-lg shadow-xl border-4 border-white animate-bounce">
          {bannerNotice}
        </div>
      )}

      {/* 頂部導覽與進度列 + ✨ 召喚 AI 魔法新題按鈕 */}
      <div className="h-[11%] bg-white/90 border-b-2 border-pink-100 flex items-center justify-between px-4 md:px-6 gap-3 z-10">
        <button
          onClick={() => setScreen('Home')}
          className="p-2 rounded-2xl bg-slate-100 hover:bg-pink-100 text-slate-500 hover:text-pink-600 transition-colors flex items-center gap-1 font-bold text-sm"
        >
          <ChevronLeft size={26} />
          <span className="hidden sm:inline">首頁</span>
        </button>

        {/* 單元小標籤（例如：數學 · 九九乘法） */}
        <div className={`px-4 py-1.5 rounded-full border-2 font-black text-sm md:text-base flex items-center gap-1.5 shadow-sm ${currentBadgeStyle.bg} ${currentBadgeStyle.text} ${currentBadgeStyle.border}`}>
          <Sparkles size={16} />
          <span>{getTopicBadgeLabel(currentProblem)}</span>
        </div>

        <div className="flex-1 max-w-xs hidden md:block px-2">
          <div className="h-4 bg-slate-100 rounded-full overflow-hidden border border-pink-200">
            <div
              className="h-full bg-gradient-to-r from-pink-400 to-purple-400 transition-all duration-500"
              style={{ width: `${((currentIndex + 1) / ROUND_TOTAL) * 100}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSummonAiPractice(selectedSubject)}
            disabled={loading}
            className="bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-white px-3.5 py-2 rounded-full font-black text-xs md:text-sm shadow-md flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
            title="呼叫 Gemini AI 生成 5 題魔法新題"
          >
            <Wand2 size={16} />
            <span>✨ 召喚 AI 魔法新題</span>
          </button>

          <div className="bg-yellow-100 px-3.5 py-1.5 rounded-full flex items-center gap-1.5 border-2 border-yellow-300">
            <Gem className="text-yellow-500" fill="currentColor" size={18} />
            <span className="font-black text-yellow-700 text-sm md:text-base">
              {currentIndex + 1} / {ROUND_TOTAL}
            </span>
          </div>
        </div>
      </div>

      {/* 題目對話氣泡區（含明顯的單元小標籤） */}
      <div className="h-[31%] flex items-center justify-center gap-4 px-6 py-4 z-10 max-w-5xl w-full mx-auto">
        <Mascot emotion={mascotEmotion} className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0" />
        <div className="flex-1 bg-white border-4 border-dashed border-pink-300 rounded-[2.5rem] rounded-bl-none p-5 relative shadow-lg flex flex-col justify-center gap-2">
          <div className="flex items-center justify-center gap-2">
            <span className={`px-3.5 py-0.5 rounded-full text-xs md:text-sm font-black border ${currentBadgeStyle.bg} ${currentBadgeStyle.text} ${currentBadgeStyle.border}`}>
              {getTopicBadgeLabel(currentProblem)}
            </span>
            {currentProblem?.isAiGenerated && (
              <span className="bg-amber-100 text-amber-700 border border-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full">
                ✨ AI 魔法新題
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <p className="flex-1 text-xl md:text-2xl font-black text-slate-700 text-center leading-relaxed">
              {feedback}
            </p>
            <button 
              onClick={() => speak(feedback)} 
              disabled={isSpeaking}
              className={`p-3 rounded-full transition-all flex-shrink-0 ${
                isSpeaking ? 'bg-pink-100 text-pink-400 animate-pulse' : 'bg-pink-50 text-pink-500 hover:scale-110'
              }`}
              title="朗讀題目"
            >
              <Volume2 size={26} />
            </button>
          </div>
        </div>
      </div>

      {/* 下方平板大按鈕作答區 */}
      <div className="h-[58%] bg-white/95 rounded-t-[3rem] shadow-2xl p-6 z-10 border-t-4 border-pink-100">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="animate-spin text-purple-500" size={64} />
            <p className="text-2xl font-black text-purple-500">{feedback}</p>
          </div>
        ) : (
          <>
            {currentProblem?.type === 'choice' && currentProblem?.options ? (
              <div className="h-full flex flex-col gap-3 max-w-5xl mx-auto">
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {currentProblem.options.map((option, i) => {
                    const optionLabels = ['A', 'B', 'C', 'D'];
                    return (
                      <button
                        key={i}
                        onClick={() => handleSelectOption(option)}
                        className="bg-gradient-to-br from-white to-pink-50/40 border-4 border-pink-200 rounded-[2rem] shadow-md hover:scale-[1.02] hover:border-pink-400 hover:shadow-xl active:scale-95 transition-all flex items-center gap-4 px-6 py-4 group cursor-pointer text-left"
                      >
                        <span className="w-11 h-11 rounded-2xl bg-pink-100 group-hover:bg-pink-500 text-pink-600 group-hover:text-white font-black text-xl flex items-center justify-center flex-shrink-0 transition-colors shadow-sm">
                          {optionLabels[i] || i + 1}
                        </span>
                        <span className="text-xl md:text-2xl font-black text-slate-700 group-hover:text-pink-600 leading-snug">
                          {option}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-center text-slate-400 font-bold text-sm">
                  ✨ 請點選一個正確的魔法答案 ✨
                </p>
              </div>
            ) : (
              <DrawingBoard ref={drawingBoardRef} isChecking={loading} onConfirm={(img) => handleNextProblem(img)} onClear={() => {}} />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default App;
