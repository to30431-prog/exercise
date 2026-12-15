import React from 'react';

interface MascotProps {
  emotion: 'idle' | 'happy' | 'thinking' | 'wrong';
  className?: string;
}

const Mascot: React.FC<MascotProps> = ({ emotion, className = 'w-16 h-16' }) => {
  const getAnimationClass = () => {
    switch (emotion) {
      case 'happy':
        return 'animate-bounce';
      case 'thinking':
        return 'animate-pulse';
      case 'wrong':
        return 'animate-shake';
      default:
        return 'animate-slow-bounce';
    }
  };

  return (
    <div className={`relative inline-flex items-center justify-center select-none ${className}`}>
      {/* 3D 玩具公仔柔和底部投影底座 */}
      <div
        className="absolute -bottom-1 w-3/4 h-2.5 rounded-full bg-pink-900/15 blur-[2px]"
        aria-hidden="true"
      />

      {/* 3D Clay 魔法小貓露娜 SVG */}
      <svg
        viewBox="0 0 120 120"
        className={`w-full h-full overflow-visible drop-shadow-[0_6px_8px_rgba(190,24,93,0.22)] transition-transform duration-300 ${getAnimationClass()}`}
        role="img"
        aria-label={`露娜魔法貓 ${emotion}`}
      >
        <defs>
          {/* 3D 巫師帽立體漸層 */}
          <linearGradient id="hatGrad3D" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c084fc" />
            <stop offset="55%" stopColor="#9333ea" />
            <stop offset="100%" stopColor="#6b21a8" />
          </linearGradient>

          {/* 3D 貓咪臉龐奶油白漸層 */}
          <radialGradient id="faceClay3D" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#fff1f2" />
            <stop offset="100%" stopColor="#fbcfe8" />
          </radialGradient>

          {/* 耳朵內側粉嫩立體漸層 */}
          <linearGradient id="earPink3D" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f472b6" />
            <stop offset="100%" stopColor="#fb7185" />
          </linearGradient>

          {/* 金色星星與飾帶漸層 */}
          <linearGradient id="goldStar3D" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>

        {/* 左耳 */}
        <path
          d="M 24 62 L 18 26 Q 17 20 23 22 L 48 40 Z"
          fill="url(#faceClay3D)"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <path d="M 26 54 L 22 30 L 42 42 Z" fill="url(#earPink3D)" opacity="0.85" />

        {/* 右耳 */}
        <path
          d="M 96 62 L 102 26 Q 103 20 97 22 L 72 40 Z"
          fill="url(#faceClay3D)"
          stroke="#ffffff"
          strokeWidth="2.5"
        />
        <path d="M 94 54 L 98 30 L 78 42 Z" fill="url(#earPink3D)" opacity="0.85" />

        {/* 3D 圓潤臉蛋主體 */}
        <ellipse
          cx="60"
          cy="70"
          rx="41"
          ry="35"
          fill="url(#faceClay3D)"
          stroke="#ffffff"
          strokeWidth="3"
        />
        {/* 臉蛋左上角玩具高光反光 */}
        <ellipse
          cx="43"
          cy="52"
          rx="14"
          ry="7"
          transform="rotate(-18 43 52)"
          fill="#ffffff"
          opacity="0.75"
        />

        {/* 3D 魔法小巫師帽 */}
        <path
          d="M 32 42 Q 60 49 88 42 L 64 7 Q 60 2 56 7 Z"
          fill="url(#hatGrad3D)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        {/* 帽沿 */}
        <ellipse
          cx="60"
          cy="41"
          rx="33"
          ry="7.5"
          fill="url(#hatGrad3D)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        {/* 帽子金色緞帶與立體星星 */}
        <path
          d="M 38 38 Q 60 44 82 38"
          fill="none"
          stroke="url(#goldStar3D)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <polygon
          points="60,18 63,25 70,25 64,29 66,36 60,32 54,36 56,29 50,25 57,25"
          fill="url(#goldStar3D)"
        />

        {/* 立體粉紅腮紅 */}
        <ellipse cx="33" cy="76" rx="7.5" ry="4.5" fill="#fb7185" opacity="0.45" />
        <ellipse cx="87" cy="76" rx="7.5" ry="4.5" fill="#fb7185" opacity="0.45" />

        {/* 根據情緒變換 3D 眼睛與表情 */}
        {emotion === 'happy' && (
          <>
            {/* 彎彎笑眼 */}
            <path
              d="M 38 66 Q 45 57 52 66"
              fill="none"
              stroke="#4c1d95"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 68 66 Q 75 57 82 66"
              fill="none"
              stroke="#4c1d95"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            {/* 開心張嘴笑 */}
            <path
              d="M 51 77 Q 60 89 69 77 Z"
              fill="#f43f5e"
              stroke="#4c1d95"
              strokeWidth="2.5"
            />
          </>
        )}

        {emotion === 'thinking' && (
          <>
            {/* 圓亮思考大眼睛（往上看） */}
            <circle cx="44" cy="65" r="6.5" fill="#3b0764" />
            <circle cx="46" cy="62" r="2.5" fill="#ffffff" />
            <circle cx="76" cy="65" r="6.5" fill="#3b0764" />
            <circle cx="78" cy="62" r="2.5" fill="#ffffff" />
            {/* 歪頭思考小嘴 */}
            <path
              d="M 54 80 Q 60 77 66 81"
              fill="none"
              stroke="#4c1d95"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </>
        )}

        {emotion === 'wrong' && (
          <>
            {/* 驚訝鼓勵眼睛 */}
            <circle cx="44" cy="66" r="6.5" fill="#3b0764" />
            <circle cx="42" cy="64" r="2.5" fill="#ffffff" />
            <circle cx="76" cy="66" r="6.5" fill="#3b0764" />
            <circle cx="74" cy="64" r="2.5" fill="#ffffff" />
            {/* O 型小嘴 */}
            <circle
              cx="60"
              cy="81"
              r="4.5"
              fill="#fb7185"
              stroke="#4c1d95"
              strokeWidth="2.5"
            />
          </>
        )}

        {emotion === 'idle' && (
          <>
            {/* 水汪汪 3D 玩具大眼睛 */}
            <circle cx="44" cy="66" r="7" fill="#3b0764" />
            <circle cx="41.5" cy="63.5" r="2.8" fill="#ffffff" />
            <circle cx="46.5" cy="68.5" r="1.3" fill="#ffffff" />

            <circle cx="76" cy="66" r="7" fill="#3b0764" />
            <circle cx="73.5" cy="63.5" r="2.8" fill="#ffffff" />
            <circle cx="78.5" cy="68.5" r="1.3" fill="#ffffff" />

            {/* 粉紅立體小鼻子與 W 貓咪微笑 */}
            <ellipse cx="60" cy="72" rx="3.5" ry="2.5" fill="#f43f5e" />
            <path
              d="M 52 77 Q 56 82 60 77 Q 64 82 68 77"
              fill="none"
              stroke="#4c1d95"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </>
        )}

        {/* 貓咪小鬍鬚 */}
        <line x1="16" y1="69" x2="27" y2="71" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="15" y1="76" x2="26" y2="76" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="104" y1="69" x2="93" y2="71" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="105" y1="76" x2="94" y2="76" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export default Mascot;
