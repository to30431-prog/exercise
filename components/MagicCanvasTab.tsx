import React, { useRef, useState, useEffect } from 'react';
import { SavedArtwork } from '../types';
import { Palette, Trash2, Save, Sparkles, Eraser, Search, Send, CheckCircle2, Loader2 } from 'lucide-react';

interface MagicCanvasTabProps {
  savedArtworks: SavedArtwork[];
  onSaveArtworks: (artworks: SavedArtwork[]) => void;
  onSendToAppraiser: (artwork?: SavedArtwork) => void;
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

const COLORS = [
  { name: '庫洛米紫', hex: '#7C3AED' },
  { name: '魔法甜粉', hex: '#EC4899' },
  { name: '酷黑線條', hex: '#1E293B' },
  { name: '草莓紅', hex: '#F43F5E' },
  { name: '陽光橘', hex: '#F97316' },
  { name: '星光金', hex: '#EAB308' },
  { name: '精靈綠', hex: '#10B981' },
  { name: '天空藍', hex: '#0EA5E9' },
];

const STAMPS = ['😈', '🎀', '🦄', '🍓', '👑', '⭐', '💖', '🌈'];

const MagicCanvasTab: React.FC<MagicCanvasTabProps> = ({
  savedArtworks,
  onSaveArtworks,
  onSendToAppraiser,
  onSubmitForParentReview,
  onShowBanner,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#7C3AED');
  const [brushSize, setBrushSize] = useState(8);
  const [isEraser, setIsEraser] = useState(false);
  const [activeStamp, setActiveStamp] = useState<string | null>(null);
  const [artTitle, setArtTitle] = useState('');
  const [lastSavedArt, setLastSavedArt] = useState<SavedArtwork | null>(null);
  const [submittingArtId, setSubmittingArtId] = useState<string | null>(null);
  const [submittedArtIds, setSubmittedArtIds] = useState<Record<string, boolean>>({});

  const initCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 720;
    canvas.height = 440;
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    initCanvas();
  }, []);

  const getCanvasCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { x, y } = getCanvasCoords(e);

    if (activeStamp) {
      ctx.font = '54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeStamp, x, y);
      return;
    }

    setIsDrawing(true);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isEraser ? '#FFFDF9' : brushColor;
    ctx.lineWidth = isEraser ? 26 : brushSize;
  };

  const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || activeStamp) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleClear = () => {
    initCanvas();
    onShowBanner('✨ 畫布已經擦乾淨囉！');
  };

  const handleSaveArtwork = (goAppraise = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const newArt: SavedArtwork = {
      id: `art_${Date.now()}`,
      title: artTitle.trim() || `雨晨的魔法畫作 #${savedArtworks.length + 1}`,
      dataUrl,
      createdAt: new Date().toLocaleDateString('zh-TW', { month: 'short', day: 'numeric' }),
    };
    const updated = [newArt, ...savedArtworks];
    onSaveArtworks(updated);
    setLastSavedArt(newArt);
    setArtTitle('');
    onShowBanner(`🎨 已儲存畫作「${newArt.title}」！可以送去鑑定或送交家長審核變成抽獎卡喔 ✨`);
    if (goAppraise) {
      onSendToAppraiser(newArt);
    }
  };

  const handleSubmitArtworkToParent = async (art: SavedArtwork) => {
    if (submittingArtId || submittedArtIds[art.id]) return;
    setSubmittingArtId(art.id);
    try {
      const ok = await onSubmitForParentReview({
        title: art.title,
        imageDataUrl: art.dataUrl,
        description: `雨晨在魔法畫布親手創作的可愛作品（${art.createdAt}）✨`,
        rarity: 'SSR',
        emoji: '🎨',
        source: 'canvas',
      });
      if (ok) {
        setSubmittedArtIds(prev => ({ ...prev, [art.id]: true }));
      }
    } finally {
      setSubmittingArtId(null);
    }
  };

  const handleDeleteArtwork = (id: string) => {
    onSaveArtworks(savedArtworks.filter(a => a.id !== id));
    if (lastSavedArt?.id === id) {
      setLastSavedArt(null);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col space-y-4">
      {/* 頂部標題 */}
      <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="toy-icon-base w-14 h-14 flex items-center justify-center bg-gradient-to-b from-pink-400 to-rose-500 shrink-0"
            style={{ '--toy-shadow': '#be123c' } as React.CSSProperties}
          >
            <Palette className="text-white" size={28} />
          </div>
          <div>
            <h2 className="toy-title-3d text-2xl sm:text-3xl font-black leading-tight">
              雨晨的魔法塗鴉畫布
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-600">
              自由畫畫、蓋上可愛印章，還能送到「鑑定師」領取魔法能量喔！🎨
            </p>
          </div>
        </div>
      </div>

      {/* 畫筆顏色與可愛印章工具列 */}
      <div className="toy-card-3d rounded-[2rem] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 顏色選擇 */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-slate-600">魔法畫筆：</span>
            {COLORS.map(c => (
              <button
                key={c.hex}
                type="button"
                onClick={() => {
                  setBrushColor(c.hex);
                  setIsEraser(false);
                  setActiveStamp(null);
                }}
                title={c.name}
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full border-3 transition-transform cursor-pointer ${
                  !isEraser && !activeStamp && brushColor === c.hex
                    ? 'scale-125 border-amber-400 shadow-md'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
            <button
              type="button"
              onClick={() => {
                setIsEraser(true);
                setActiveStamp(null);
              }}
              className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 cursor-pointer border-2 ${
                isEraser
                  ? 'bg-amber-400 text-white border-amber-500'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <Eraser size={15} /> 橡皮擦
            </button>
          </div>

          {/* 粗細選擇 */}
          <div className="flex items-center gap-1.5">
            {[5, 10, 18].map(sz => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setBrushSize(sz);
                  setIsEraser(false);
                  setActiveStamp(null);
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-black border-2 cursor-pointer ${
                  brushSize === sz && !isEraser && !activeStamp
                    ? 'bg-purple-600 text-white border-purple-700'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {sz === 5 ? '細筆' : sz === 10 ? '中筆' : '粗筆'}
              </button>
            ))}
          </div>
        </div>

        {/* 貼紙印章列 */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-xs font-black text-purple-700">✨ 點選印章蓋在畫布上：</span>
          {STAMPS.map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setActiveStamp(activeStamp === st ? null : st)}
              className={`w-9 h-9 rounded-xl text-xl flex items-center justify-center cursor-pointer transition-all border-2 ${
                activeStamp === st
                  ? 'bg-amber-100 border-amber-400 scale-115 shadow-sm'
                  : 'bg-slate-50 border-slate-200 hover:bg-purple-50'
              }`}
            >
              {st}
            </button>
          ))}
          {activeStamp && (
            <button
              type="button"
              onClick={() => setActiveStamp(null)}
              className="text-xs font-black text-rose-500 underline ml-1 cursor-pointer"
            >
              切換回畫筆
            </button>
          )}
        </div>

        {/* 畫布本體 */}
        <div className="w-full rounded-3xl border-4 border-pink-200 overflow-hidden shadow-inner bg-[#FFFDF9]">
          <canvas
            ref={canvasRef}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
            className="w-full h-[260px] sm:h-[340px] touch-none cursor-crosshair block"
          />
        </div>

        {/* 底部操作列 */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <input
            type="text"
            value={artTitle}
            onChange={e => setArtTitle(e.target.value)}
            placeholder="幫這幅畫取個名字..."
            className="flex-1 min-w-[160px] px-4 py-2.5 rounded-2xl border-2 border-pink-200 font-bold text-sm text-slate-700 focus:outline-none focus:border-pink-400"
          />
          <button
            type="button"
            onClick={handleClear}
            className="toy-card-3d px-4 py-2.5 rounded-2xl font-black text-sm text-rose-500 flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 size={17} /> 清空畫布
          </button>
          <button
            type="button"
            onClick={() => handleSaveArtwork(false)}
            className="toy-btn-primary text-white px-5 py-2.5 rounded-2xl font-black text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={17} /> 儲存作品
          </button>
          <button
            type="button"
            onClick={() => handleSaveArtwork(true)}
            className="toy-btn-amber text-white px-5 py-2.5 rounded-2xl font-black text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Search size={17} /> 儲存並送去鑑定師 ✨
          </button>
        </div>
        {/* 剛儲存作品後的立即送審行動區 */}
        {lastSavedArt && (
          <div className="rounded-2xl bg-gradient-to-r from-purple-50 via-pink-50 to-amber-50 border-2 border-purple-200 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl overflow-hidden border-2 border-white shadow-xs bg-white shrink-0">
                <img
                  src={lastSavedArt.dataUrl}
                  alt={lastSavedArt.title}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-black text-sm text-purple-900 truncate">
                  🎉 已儲存「{lastSavedArt.title}」！
                </p>
                <p className="text-xs font-bold text-slate-600">
                  想把這幅畫變成首飾盒專屬抽獎卡嗎？送給爸媽審核通過就會登場喔！
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSubmitArtworkToParent(lastSavedArt)}
              disabled={submittingArtId === lastSavedArt.id || Boolean(submittedArtIds[lastSavedArt.id])}
              className={`px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                submittedArtIds[lastSavedArt.id]
                  ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-300 cursor-default'
                  : 'toy-btn-primary text-white disabled:opacity-60'
              }`}
            >
              {submittingArtId === lastSavedArt.id ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>壓縮並送審中...</span>
                </>
              ) : submittedArtIds[lastSavedArt.id] ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>已送交家長審核 ✓</span>
                </>
              ) : (
                <>
                  <Send size={15} />
                  <span>✨ 送交家長審核（變成抽獎卡）</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* 雨晨的作品畫廊 */}
      {savedArtworks.length > 0 && (
        <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
          <h3 className="font-black text-lg text-purple-800 flex items-center gap-2">
            <Sparkles size={18} className="text-amber-500" />
            雨晨的魔法美術館（共 {savedArtworks.length} 幅作品）
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {savedArtworks.map(art => {
              const isSubmitting = submittingArtId === art.id;
              const isSubmitted = Boolean(submittedArtIds[art.id]);
              return (
                <div
                  key={art.id}
                  className="rounded-2xl border-2 border-purple-100 bg-white p-2.5 flex flex-col gap-2 shadow-xs"
                >
                  <div className="h-28 rounded-xl overflow-hidden bg-amber-50/40 border border-slate-100">
                    <img src={art.dataUrl} alt={art.title} className="w-full h-full object-contain" />
                  </div>
                  <div className="flex items-center justify-between gap-1 px-1">
                    <div className="min-w-0">
                      <p className="font-black text-xs sm:text-sm text-slate-800 truncate">{art.title}</p>
                      <p className="text-[11px] font-bold text-slate-400">{art.createdAt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteArtwork(art.id)}
                      className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                      title="刪除作品"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSubmitArtworkToParent(art)}
                    disabled={isSubmitting || isSubmitted}
                    className={`w-full py-1.5 px-2.5 rounded-xl font-black text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      isSubmitted
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 disabled:opacity-60'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>送審上傳中...</span>
                      </>
                    ) : isSubmitted ? (
                      <>
                        <CheckCircle2 size={13} />
                        <span>已送家長審核</span>
                      </>
                    ) : (
                      <>
                        <Send size={12} />
                        <span>✨ 送交家長審核</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default MagicCanvasTab;
