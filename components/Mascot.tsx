
import React from 'react';

interface MascotProps {
  emotion: 'idle' | 'happy' | 'thinking' | 'wrong';
  className?: string;
}

const Mascot: React.FC<MascotProps> = ({ emotion, className }) => {
  // 根據情緒選擇對應的 Twemoji SVG 網址
  const getMascotSrc = () => {
    switch (emotion) {
      case 'thinking':
        // 歪嘴貓 (Cat with Wry Smile)
        return 'https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f63c.svg';
      case 'wrong':
        // 驚訝貓 (Weary Cat / Surprised)
        return 'https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f640.svg';
      case 'idle':
      case 'happy':
      default:
        // 笑臉貓 (Grinning Cat with Smiling Eyes)
        return 'https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/1f638.svg';
    }
  };

  const getAnimationClass = () => {
    switch (emotion) {
      case 'happy':
        return 'animate-bounce';
      case 'thinking':
        return 'animate-pulse';
      case 'wrong':
        return 'animate-shake'; // 沿用之前 index.html 定義的 shake
      default:
        return 'animate-slow-bounce'; // 沿用之前 index.html 定義的 slow-bounce
    }
  };

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <img
        src={getMascotSrc()}
        alt={`Mascot ${emotion}`}
        className={`w-40 h-40 object-contain drop-shadow-lg transition-all duration-300 ${getAnimationClass()}`}
      />
      
      {/* 開心時的額外發光效果 */}
      {emotion === 'happy' && (
        <div className="absolute inset-0 bg-yellow-400/20 blur-2xl rounded-full -z-10 animate-ping" />
      )}
    </div>
  );
};

export default Mascot;
