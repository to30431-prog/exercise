
import React, { useState, useEffect, useRef } from 'react';
import { AppScreen, MathProblem, ExerciseConfig, Subject, BatchResult } from './types';
import { generateProblems, checkBatchAnswers, checkSingleAnswer, textToSpeech } from './services/geminiService';
import DrawingBoard, { DrawingBoardHandle } from './components/DrawingBoard';
import Mascot from './components/Mascot';
import { 
  ChevronLeft, RotateCcw, Sparkles, Star, Zap, Languages, Puzzle,
  Heart, Gem, BookOpen, Target, Moon, ClipboardCheck, ArrowRight, CheckCircle2, AlertCircle, Loader2, RefreshCw, Volume2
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

const CACHE_KEY = 'magic_classroom_problems';

const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('Home');
  const [problems, setProblems] = useState<MathProblem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gems, setGems] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [feedback, setFeedback] = useState<string>('');
  const [mascotEmotion, setMascotEmotion] = useState<'idle' | 'happy' | 'thinking' | 'wrong'>('idle');
  const [correctionMode, setCorrectionMode] = useState<number | null>(null);
  const [errorCooldown, setErrorCooldown] = useState<number>(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const drawingBoardRef = useRef<DrawingBoardHandle>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ROUND_TOTAL = 5;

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
      ctx.font = 'bold 80px "Noto Sans TC"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // 如果文字太長，縮小字體
      if (text.length > 2) ctx.font = 'bold 40px "Noto Sans TC"';
      ctx.fillText(text, 200, 200);
    }
    return canvas.toDataURL();
  };

  // 檢查是否有緩存題目
  useEffect(() => {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) {
          setProblems(parsed);
          // 找到最後一個進度
          const lastIndex = parsed.findIndex(p => p.status === 'current');
          setCurrentIndex(lastIndex === -1 ? 0 : lastIndex);
        }
      } catch (e) {
        localStorage.removeItem(CACHE_KEY);
      }
    }
  }, []);

  const saveToCache = (problemsToCache: MathProblem[]) => {
    localStorage.setItem(CACHE_KEY, JSON.stringify(problemsToCache));
  };

  const speak = async (text: string) => {
    if (!text) return;
    setIsSpeaking(true);
    try {
      const audioUrl = await textToSpeech(text);
      if (audioUrl) {
        // Stop any existing audio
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
    if (feedback && screen !== 'Home') {
      speak(feedback);
    }
  }, [feedback, screen]);

  const startPractice = async (subject: Subject) => {
    // 如果已有緩存且是相同科目，直接開始
    if (problems.length > 0 && problems[0].subject === subject) {
      setFeedback(problems[currentIndex].question);
      setScreen('Practice');
      return;
    }

    setLoading(true);
    setMascotEmotion('thinking');
    try {
      const data = await generateProblems({ subject, count: ROUND_TOTAL });
      const newProblems = data.map((p, i) => ({ ...p, status: i === 0 ? 'current' : 'pending' } as MathProblem));
      setProblems(newProblems);
      saveToCache(newProblems);
      setCurrentIndex(0);
      setFeedback(data[0].question);
      setMascotEmotion('idle');
      setScreen('Practice');
    } catch (err: any) {
      console.error(err);
      setMascotEmotion('wrong');
      setFeedback('魔法能量補充中 (配額限制)，請等 30 秒後再試試看喔！');
      setErrorCooldown(30);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (errorCooldown > 0) {
      const timer = setTimeout(() => setErrorCooldown(errorCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [errorCooldown]);

  const handleNextProblem = (imageData: string) => {
    const updated = [...problems];
    updated[currentIndex].userImage = imageData;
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
          status: res?.isCorrect ? 'correct' : ('incorrect' as any),
          aiFeedback: res?.feedback || (res?.isCorrect ? '太棒了！' : '加油喔！')
        };
      });
      setProblems(graded);
      saveToCache(graded);
      setCorrectCount(graded.filter(p => p.status === 'correct').length);
      setScreen('Review');
      setMascotEmotion('idle');
    } catch (err) {
      setMascotEmotion('wrong');
      setFeedback('批改魔法暫時失效，請稍候再按一次送出。');
    } finally {
      setLoading(false);
    }
  };

  const handleCorrection = async (imageData: string) => {
    if (correctionMode === null) return;
    setMascotEmotion('thinking');
    try {
      const isCorrect = await checkSingleAnswer(imageData, problems[correctionMode].answer);
      if (isCorrect) {
        const updated = [...problems];
        updated[correctionMode].status = 'correct';
        updated[correctionMode].aiFeedback = '訂正成功！妳好棒 ✨';
        setProblems(updated);
        saveToCache(updated);
        setCorrectCount(updated.filter(p => p.status === 'correct').length);
        setCorrectionMode(null);
        setMascotEmotion('happy');
      } else {
        setMascotEmotion('wrong');
      }
    } catch (err) {
      setMascotEmotion('wrong');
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

  if (screen === 'Home') {
    return (
      <div className="h-screen bg-gradient-to-br from-pink-50 via-purple-50 to-sky-50 flex flex-col p-8 items-center justify-center relative">
        <MagicBackground />
        <div className="z-10 text-center space-y-8 max-w-lg w-full">
          <Mascot emotion={mascotEmotion} className="mx-auto" />
          <h1 className="text-5xl font-black text-pink-600 drop-shadow-sm">雨晨魔法教室</h1>
          <p className="text-purple-400 font-bold text-xl">
            {errorCooldown > 0 ? `請等待休息：${errorCooldown}秒` : '準備好挑戰 5 顆魔法球了嗎？🧚‍♀️'}
          </p>
          
          <div className="flex flex-col gap-4">
            <button 
              onClick={() => startPractice('mixed')} 
              disabled={loading || errorCooldown > 0}
              className="bg-gradient-to-r from-pink-400 via-purple-400 to-sky-400 text-white p-8 rounded-[3rem] shadow-xl hover:scale-105 transition-all flex flex-col items-center gap-4 border-8 border-white/30 disabled:opacity-50 group"
            >
              <div className="p-5 bg-white/20 rounded-full group-hover:rotate-12 transition-transform">
                <Sparkles size={48} />
              </div>
              <div className="text-center">
                <span className="font-black text-3xl block mb-1">開始魔法冒險</span>
                <span className="font-bold text-white/80 text-lg">綜合題庫隨機挑戰 ✨</span>
              </div>
            </button>
          </div>
          
          {problems.length > 0 && (
            <button onClick={resetGame} className="text-slate-400 underline font-bold flex items-center gap-2 mx-auto">
              <RefreshCw size={16} /> 放棄進度，重新開始
            </button>
          )}
        </div>
        {loading && <div className="fixed inset-0 bg-white/80 z-50 flex flex-col items-center justify-center"><Loader2 className="animate-spin text-pink-500 mb-4" size={48} /><p className="text-2xl font-black text-pink-500">正在召喚魔法題目...</p></div>}
      </div>
    );
  }

  if (screen === 'Review') {
    return (
      <div className="h-screen bg-pink-50 flex flex-col p-6 relative overflow-hidden">
        <MagicBackground />
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-black text-pink-600 flex items-center gap-2"><ClipboardCheck /> 批改完成！</h2>
          <div className="bg-white px-4 py-2 rounded-full border-2 border-pink-200 font-bold text-pink-500">得分: {correctCount * 20}</div>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-4 pb-20">
          {problems.map((p, idx) => (
            <div key={idx} className={`bg-white rounded-3xl p-4 shadow-md border-4 ${p.status === 'correct' ? 'border-green-100' : 'border-red-100'} flex gap-4 items-center`}>
              <div className="w-16 h-16 bg-slate-50 rounded-xl overflow-hidden border flex-shrink-0">
                <img src={p.userImage} className="w-full h-full object-cover" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-black text-slate-700">{p.question}</p>
                <p className={`text-xs font-bold ${p.status === 'correct' ? 'text-green-500' : 'text-red-400'}`}>{p.aiFeedback}</p>
              </div>
              {p.status === 'correct' ? <CheckCircle2 className="text-green-500" /> : (
                <button onClick={() => { setCorrectionMode(idx); setFeedback(p.question); }} className="bg-red-400 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-sm">訂正</button>
              )}
            </div>
          ))}
        </div>

        <div className="fixed bottom-6 left-6 right-6 flex gap-3">
          <button onClick={resetGame} className="flex-1 bg-white border-4 border-pink-200 text-pink-400 py-4 rounded-full text-xl font-black shadow-lg">新的挑戰</button>
          <button onClick={() => setScreen('Home')} className="flex-1 bg-gradient-to-r from-pink-400 to-purple-500 text-white py-4 rounded-full text-xl font-black shadow-lg">回到首頁</button>
        </div>

        {correctionMode !== null && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 p-6 flex flex-col">
            <div className="bg-white rounded-[3rem] p-6 flex-1 flex flex-col shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-black text-purple-600 flex items-center gap-2"><AlertCircle /> 魔法訂正</h3>
                <button onClick={() => setCorrectionMode(null)} className="text-slate-400 font-bold text-2xl">×</button>
              </div>
              <div className="flex items-center justify-center gap-4 mb-6">
                <p className="text-2xl font-black text-center text-slate-700">{problems[correctionMode].question}</p>
                <button 
                  onClick={() => speak(problems[correctionMode].question)} 
                  disabled={isSpeaking}
                  className={`p-2 rounded-full transition-all ${isSpeaking ? 'bg-purple-100 text-purple-400 animate-pulse' : 'bg-purple-50 text-purple-500 hover:scale-110'}`}
                >
                  <Volume2 size={24} />
                </button>
              </div>
              <div className="flex-1">
                {problems[correctionMode]?.type === 'choice' && problems[correctionMode]?.options ? (
                  <div className="h-full flex flex-col gap-4">
                    <div className="flex-1 grid grid-cols-2 gap-4">
                      {problems[correctionMode].options.map((option, i) => (
                        <button
                          key={i}
                          onClick={() => handleCorrection(textToImage(option))}
                          className="bg-white border-4 border-purple-100 rounded-[2rem] shadow-md hover:scale-105 hover:border-purple-300 transition-all flex items-center justify-center p-4 group"
                        >
                          <span className="text-2xl font-black text-slate-700 group-hover:text-purple-600">{option}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <DrawingBoard ref={drawingBoardRef} isChecking={loading} onConfirm={handleCorrection} onClear={() => {}} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50 relative overflow-hidden">
      <MagicBackground />
      <div className="h-[10%] bg-white/80 border-b-2 flex items-center justify-between px-6 z-10">
        <button onClick={() => setScreen('Home')} className="text-slate-400"><ChevronLeft size={32} /></button>
        <div className="flex-1 px-10">
          <div className="h-4 bg-slate-100 rounded-full overflow-hidden border">
            <div className="h-full bg-pink-400 transition-all duration-500" style={{ width: `${((currentIndex + 1) / ROUND_TOTAL) * 100}%` }} />
          </div>
        </div>
        <div className="bg-yellow-100 px-4 py-1 rounded-full flex items-center gap-2 border border-yellow-200"><Gem className="text-yellow-500" fill="currentColor" size={18} /><span className="font-bold text-yellow-700">{currentIndex + 1}/{ROUND_TOTAL}</span></div>
      </div>

      <div className="h-[30%] flex items-end justify-center gap-4 px-6 pb-6 z-10">
        <Mascot emotion={mascotEmotion} className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0" />
        <div className="flex-1 bg-white border-4 border-dashed border-pink-300 rounded-[2.5rem] rounded-bl-none p-5 relative shadow-lg flex items-center gap-3">
          <div className="absolute -left-4 bottom-0 w-8 h-8 bg-white border-l-4 border-pink-300 skew-x-[45deg]" />
          <p className="flex-1 text-xl md:text-2xl font-black text-slate-700 text-center leading-relaxed">{feedback}</p>
          <button 
            onClick={() => speak(feedback)} 
            disabled={isSpeaking}
            className={`p-2 rounded-full transition-all ${isSpeaking ? 'bg-pink-100 text-pink-400 animate-pulse' : 'bg-pink-50 text-pink-500 hover:scale-110'}`}
          >
            <Volume2 size={24} />
          </button>
        </div>
      </div>

      <div className="h-[60%] bg-white/90 rounded-t-[3rem] shadow-2xl p-6 z-10">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="animate-spin text-purple-500" size={64} />
            <p className="text-2xl font-black text-purple-500">{feedback}</p>
          </div>
        ) : (
          <>
            {problems[currentIndex]?.type === 'choice' && problems[currentIndex]?.options ? (
              <div className="h-full flex flex-col gap-4">
                <div className="flex-1 grid grid-cols-2 gap-4">
                  {problems[currentIndex].options.map((option, i) => (
                    <button
                      key={i}
                      onClick={() => handleNextProblem(textToImage(option))}
                      className="bg-white border-4 border-pink-100 rounded-[2rem] shadow-md hover:scale-105 hover:border-pink-300 transition-all flex items-center justify-center p-4 group"
                    >
                      <span className="text-2xl font-black text-slate-700 group-hover:text-pink-600">{option}</span>
                    </button>
                  ))}
                </div>
                <p className="text-center text-slate-400 font-bold">✨ 請點選一個正確答案 ✨</p>
              </div>
            ) : (
              <DrawingBoard ref={drawingBoardRef} isChecking={loading} onConfirm={handleNextProblem} onClear={() => {}} />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default App;
