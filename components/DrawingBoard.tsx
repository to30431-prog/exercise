
import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { Trash2, Sparkles, Loader2, ArrowRight, ClipboardCheck } from 'lucide-react';

interface DrawingBoardProps {
  onConfirm: (image: string) => void;
  onClear: () => void;
  isChecking: boolean;
}

export interface DrawingBoardHandle {
  clear: () => void;
}

const DrawingBoard = forwardRef<DrawingBoardHandle, DrawingBoardProps>(({ onConfirm, onClear, isChecking }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useImperativeHandle(ref, () => ({
    clear: clearCanvas
  }));

  const setupCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const container = canvas.parentElement;
    if (!container) return;
    
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    drawGrid(ctx, rect.width, rect.height);
  };

  const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.fillStyle = "#FFFBEB";
    ctx.fillRect(0, 0, width, height);
    ctx.beginPath();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.5)"; 
    ctx.lineWidth = 1;
    const spacing = 40;
    for (let x = 0; x <= width; x += spacing) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 0; y <= height; y += spacing) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#7C3AED'; 
    ctx.lineWidth = 10;
    ctx.shadowBlur = 4;
    ctx.shadowColor = 'rgba(124, 58, 237, 0.4)';
  };

  useEffect(() => {
    setupCanvas();
    const handleResize = () => setupCanvas();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (isChecking) return;
    setIsDrawing(true);
    const { x, y } = getPos(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) { ctx.beginPath(); ctx.moveTo(x, y); }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || isChecking) return;
    const { x, y } = getPos(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) { ctx.lineTo(x, y); ctx.stroke(); }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const rect = canvas.getBoundingClientRect();
      drawGrid(ctx, rect.width, rect.height);
      onClear();
    }
  };

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex-1 border-4 border-pink-100 rounded-[2.5rem] overflow-hidden shadow-inner relative bg-[#FFFBEB]">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={() => setIsDrawing(false)}
          onMouseOut={() => setIsDrawing(false)}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={() => setIsDrawing(false)}
          className="w-full h-full cursor-crosshair touch-none"
        />
        {isChecking && (
          <div className="absolute inset-0 bg-white/30 flex items-center justify-center backdrop-blur-[1px] z-10">
            <Loader2 className="animate-spin text-purple-600" size={48} />
          </div>
        )}
      </div>
      
      <div className="flex gap-3 h-16">
        <button onClick={clearCanvas} className="flex-1 bg-white border-4 border-pink-100 text-pink-400 rounded-3xl font-black hover:bg-pink-50 flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95">
          <Trash2 size={20} /> 重寫
        </button>
        <button onClick={() => canvasRef.current && onConfirm(canvasRef.current.toDataURL())} disabled={isChecking} className="flex-[2] bg-gradient-to-r from-pink-400 to-purple-500 text-white rounded-3xl font-black text-xl shadow-lg hover:brightness-105 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
          確認作答 <ArrowRight size={24} />
        </button>
      </div>
    </div>
  );
});

export default DrawingBoard;
