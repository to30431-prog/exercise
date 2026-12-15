import React, { useState, useRef, useEffect } from 'react';
import { SavedArtwork } from '../types';
import { appraiseMagicItem, AppraisalReport } from '../services/geminiService';
import { speakText, stopSpeech } from '../src/services/speechService';
import Mascot from './Mascot';
import {
  Search,
  Sparkles,
  Upload,
  Star,
  Volume2,
  Award,
  Palette,
  Loader2,
  Gem,
  Send,
  CheckCircle2,
} from 'lucide-react';

interface AppraiserTabProps {
  magicEnergy: number;
  onUpdateEnergy: (newEnergy: number) => void;
  savedArtworks: SavedArtwork[];
  initialArtwork?: SavedArtwork | null;
  onSubmitForParentReview: (payload: {
    title: string;
    imageDataUrl: string;
    description?: string;
    rarity?: 'SSR' | 'SR' | 'R';
    emoji?: string;
    source: 'canvas' | 'appraiser';
  }) => Promise<boolean>;
  onShowBanner: (msg: string) => void;
}

const AppraiserTab: React.FC<AppraiserTabProps> = ({
  magicEnergy,
  onUpdateEnergy,
  savedArtworks,
  initialArtwork,
  onSubmitForParentReview,
  onShowBanner,
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(
    initialArtwork?.dataUrl || (savedArtworks.length > 0 ? savedArtworks[0].dataUrl : null)
  );
  const [itemName, setItemName] = useState<string>(initialArtwork?.title || '');
  const [category, setCategory] = useState<string>('魔法畫作');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AppraisalReport | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [submittedForReview, setSubmittedForReview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialArtwork) {
      setSelectedImage(initialArtwork.dataUrl);
      setItemName(initialArtwork.title);
      setReport(null);
      setSubmittedForReview(false);
    }
  }, [initialArtwork]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
        setReport(null);
        setSubmittedForReview(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateQuickSample = (emoji: string, label: string, bg: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 400, 400);
      ctx.font = '140px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, 200, 175);
      ctx.fillStyle = '#6b21a8';
      ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
      ctx.fillText(label, 200, 320);
    }
    setSelectedImage(canvas.toDataURL('image/png'));
    setItemName(label);
    setReport(null);
    setSubmittedForReview(false);
  };

  const handleStartAppraisal = async () => {
    if (!selectedImage) {
      onShowBanner('💡 請先上傳一張照片，或從下方選擇雨晨的畫布作品喔！');
      return;
    }
    setLoading(true);
    setSubmittedForReview(false);
    try {
      const result = await appraiseMagicItem(selectedImage, itemName || '雨晨的魔法寶物', category);
      setReport(result);
      const bonus = result.bonusPoints || 30;
      onUpdateEnergy(magicEnergy + bonus);
      onShowBanner(`🔮 鑑定完成！獲得 +${bonus} 點魔法能量獎勵！`);
    } finally {
      setLoading(false);
    }
  };

  const handleSendAppraisedItemForReview = async () => {
    if (!selectedImage || !report || isSubmittingReview || submittedForReview) return;
    setIsSubmittingReview(true);
    try {
      const rarityUpper = report.rarity.toUpperCase();
      const parsedRarity: 'SSR' | 'SR' | 'R' = rarityUpper.includes('SSR')
        ? 'SSR'
        : rarityUpper.includes('SR')
          ? 'SR'
          : 'R';
      const cleanTitle =
        itemName.trim() || report.itemTitle.replace(/^✨\s*/, '').trim() || '雨晨的魔法鑑定寶物';

      const ok = await onSubmitForParentReview({
        title: cleanTitle,
        imageDataUrl: selectedImage,
        description: `${report.comment}（鑑定評分 ${report.score} 分）`,
        rarity: parsedRarity,
        emoji: '🔮',
        source: 'appraiser',
      });
      if (ok) {
        setSubmittedForReview(true);
      }
    } finally {
      setIsSubmittingReview(false);
    }
  };

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleSpeakReport = async (text: string) => {
    await speakText(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col space-y-4">
      {/* 頂部標題卡 */}
      <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="toy-icon-base w-14 h-14 flex items-center justify-center bg-gradient-to-b from-purple-400 to-indigo-600 shrink-0"
            style={{ '--toy-shadow': '#4338ca' } as React.CSSProperties}
          >
            <Search className="text-amber-300" size={28} />
          </div>
          <div>
            <h2 className="toy-title-3d text-2xl sm:text-3xl font-black leading-tight">
              露娜魔法鑑定師
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-600">
              把雨晨的畫作、玩具或庫洛米收藏交給水晶球鑑定，領取魔法能量 ✨
            </p>
          </div>
        </div>

        <div className="toy-badge-3d px-4 py-2 rounded-full flex items-center gap-2">
          <Gem className="text-pink-500" fill="currentColor" size={20} />
          <span className="font-black text-pink-600 text-base tabular-nums">{magicEnergy} 點</span>
        </div>
      </div>

      {/* 主鑑定互動區 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 左側：上傳照片或選取畫布作品 */}
        <div className="toy-card-3d rounded-[2rem] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="font-black text-lg text-purple-800 flex items-center gap-2">
              <Sparkles size={20} className="text-pink-500" />
              1. 放上要鑑定的寶物或作品
            </h3>

            {/* 圖片預覽框 */}
            <div className="w-full h-52 rounded-3xl bg-gradient-to-b from-purple-50 to-pink-50 border-3 border-dashed border-purple-200 flex items-center justify-center overflow-hidden relative">
              {selectedImage ? (
                <img src={selectedImage} alt="待鑑定寶物" className="w-full h-full object-contain" />
              ) : (
                <div className="text-center p-4 space-y-2">
                  <Mascot emotion="thinking" className="w-16 h-16 mx-auto" />
                  <p className="text-sm font-black text-purple-600">
                    點下方上傳照片，或點選範例寶物 ✨
                  </p>
                </div>
              )}
            </div>

            {/* 上傳與快速寶物按鈕 */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="toy-btn-primary text-white px-4 py-2.5 rounded-2xl font-black text-sm flex items-center gap-2 cursor-pointer flex-1 justify-center"
              >
                <Upload size={18} />
                <span>拍照 / 選擇照片</span>
              </button>
            </div>

            {/* 快速測試寶物與雨晨畫布作品 */}
            <div className="space-y-1.5">
              <span className="text-xs font-black text-slate-500 block">
                或直接挑選寶物與畫布作品鑑定：
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCreateQuickSample('😈', '庫洛米星光徽章', '#fae8ff')}
                  className="toy-card-3d px-3 py-1.5 rounded-xl text-xs font-black text-purple-700 cursor-pointer"
                >
                  😈 庫洛米徽章
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateQuickSample('🦄', '彩虹獨角獸塗鴉', '#e0f2fe')}
                  className="toy-card-3d px-3 py-1.5 rounded-xl text-xs font-black text-sky-700 cursor-pointer"
                >
                  🦄 獨角獸塗鴉
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateQuickSample('👑', '粉紅公主寶石皇冠', '#ffe4e6')}
                  className="toy-card-3d px-3 py-1.5 rounded-xl text-xs font-black text-rose-700 cursor-pointer"
                >
                  👑 公主皇冠
                </button>
              </div>

              {savedArtworks.length > 0 && (
                <div className="pt-2">
                  <span className="text-xs font-black text-pink-600 flex items-center gap-1 mb-1.5">
                    <Palette size={14} /> 雨晨在「畫布」儲存的畫作：
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {savedArtworks.map(art => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          setSelectedImage(art.dataUrl);
                          setItemName(art.title);
                          setReport(null);
                          setSubmittedForReview(false);
                        }}
                        className="w-14 h-14 rounded-xl border-2 border-pink-300 overflow-hidden shrink-0 bg-white hover:scale-105 transition-transform cursor-pointer"
                      >
                        <img src={art.dataUrl} alt={art.title} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 寶物名稱與開始鑑定按鈕 */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex gap-2">
              <input
                type="text"
                value={itemName}
                onChange={e => setItemName(e.target.value)}
                placeholder="幫寶物取個名字（可選）..."
                className="flex-1 px-3.5 py-2 rounded-xl border-2 border-purple-200 font-bold text-sm text-slate-700 focus:outline-none focus:border-purple-500"
              />
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border-2 border-purple-200 font-black text-xs text-purple-700 bg-purple-50"
              >
                <option value="魔法畫作">🎨 魔法畫作</option>
                <option value="庫洛米收藏">😈 庫洛米收藏</option>
                <option value="滿分考卷/作業">💯 優秀作業</option>
                <option value="心愛玩具">🧸 心愛玩具</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleStartAppraisal}
              disabled={loading}
              className="w-full toy-btn-amber text-white py-3.5 rounded-2xl font-black text-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={22} className="animate-spin" />
                  <span>露娜老師正在施展鑑定魔法...</span>
                </>
              ) : (
                <>
                  <Sparkles size={22} />
                  <span>🔮 開始魔法鑑定（領取能量）</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 右側：水晶球鑑定報告 */}
        <div className="toy-card-3d rounded-[2rem] p-5 flex flex-col justify-center items-center text-center min-h-[320px]">
          {report ? (
            <div className="w-full space-y-4">
              <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-purple-600 text-white font-black text-sm shadow-sm">
                <Award size={16} />
                <span>{report.rarity}</span>
              </div>

              <h3 className="text-2xl font-black text-purple-900">{report.itemTitle}</h3>

              <div className="flex items-center justify-center gap-4">
                <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl px-4 py-2">
                  <span className="text-xs font-bold text-amber-700 block">魔法指數</span>
                  <span className="text-2xl font-black text-amber-600 tabular-nums">{report.score} 分</span>
                </div>
                <div className="bg-pink-50 border-2 border-pink-200 rounded-2xl px-4 py-2">
                  <span className="text-xs font-bold text-pink-700 block">獲得能量</span>
                  <span className="text-2xl font-black text-pink-600 tabular-nums">+{report.bonusPoints} 點</span>
                </div>
              </div>

              <div className="bg-purple-50/90 border-2 border-purple-200 rounded-3xl p-4 text-left relative">
                <div className="flex items-start gap-3">
                  <Mascot emotion="happy" className="w-12 h-12 shrink-0" />
                  <p className="text-sm sm:text-base font-black text-slate-700 leading-relaxed flex-1">
                    {report.comment}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSpeakReport(report.comment)}
                    className={`p-2.5 rounded-full shadow-xs hover:scale-110 transition-transform cursor-pointer shrink-0 ${
                      isSpeaking
                        ? 'bg-purple-200 text-purple-700 animate-pulse'
                        : 'bg-white text-purple-600'
                    }`}
                    title="朗讀鑑定評語"
                  >
                    <Volume2 size={20} />
                  </button>
                </div>
              </div>

              {/* 鑑定完成後送交家長審核，通過即變成專屬抽獎卡 */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleSendAppraisedItemForReview}
                  disabled={isSubmittingReview || submittedForReview}
                  className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    submittedForReview
                      ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-300 cursor-default'
                      : 'toy-btn-primary text-white disabled:opacity-60'
                  }`}
                >
                  {isSubmittingReview ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>正在壓縮並送交家長審核...</span>
                    </>
                  ) : submittedForReview ? (
                    <>
                      <CheckCircle2 size={18} />
                      <span>已送交家長審核 ✓（通過就會加入抽獎池）</span>
                    </>
                  ) : (
                    <>
                      <Send size={17} />
                      <span>✨ 送交家長審核（變成抽獎卡）</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 max-w-xs">
              <Mascot emotion="idle" className="w-24 h-24 mx-auto" />
              <h4 className="text-xl font-black text-purple-800">等待寶物放入水晶球...</h4>
              <p className="text-xs sm:text-sm font-bold text-slate-500 leading-relaxed">
                無論是雨晨在「畫布」畫的塗鴉、喜歡的庫洛米貼紙，或是認真寫的作業，露娜老師都能幫妳鑑定出專屬的魔法等級喔！
              </p>
              <div className="flex justify-center gap-1 text-amber-400">
                <Star size={20} fill="currentColor" />
                <Star size={20} fill="currentColor" />
                <Star size={20} fill="currentColor" />
                <Star size={20} fill="currentColor" />
                <Star size={20} fill="currentColor" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AppraiserTab;
