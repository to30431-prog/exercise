import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BottomTab,
  CompanionPet,
  GachaCard,
  Grade2Question,
  MagicAcademyState,
  PlayerProfile,
  RewardCardItem,
  SavedArtwork,
} from './types';
import {
  loadMagicAcademyState,
  saveMagicAcademyState,
  upsertWrongQuestions,
  resolveWrongQuestion,
  addCompanionExp,
  appendGachaHistory,
} from './services/academyStateService';
import { getAnsweredIds } from './services/geminiService';
import {
  fetchCloudCards,
  getCachedCloudCards,
  mergeCloudAndLocalCards,
} from './src/services/cloudCardService';
import ClassroomQuizEngine from './components/ClassroomQuizEngine';
import JewelryBoxTab from './components/JewelryBoxTab';
import AppraiserTab from './components/AppraiserTab';
import MagicCanvasTab from './components/MagicCanvasTab';
import ParentAdminTab from './components/ParentAdminTab';
import PlayerCompanionModal from './components/PlayerCompanionModal';
import {
  Sparkles,
  Star,
  Gift,
  Compass,
  Search,
  Palette,
  ShieldCheck,
} from 'lucide-react';

/* 柔和明亮的 3D 魔法天空背景（粉藍、淡紫、奶油白漸層 + 低干擾立體雲朵與星星） */
const MagicBackground: React.FC = () => (
  <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
    <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-sky-200/45 blur-3xl" />
    <div className="absolute top-1/4 -right-24 w-96 h-96 rounded-full bg-purple-200/40 blur-3xl" />
    <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-amber-100/60 blur-3xl" />

    <svg
      className="absolute top-6 left-[4%] w-28 h-16 opacity-60 animate-float-cloud"
      viewBox="0 0 120 64"
      fill="none"
    >
      <path
        d="M28 54H94C104.5 54 113 45.5 113 35C113 25.2 105.6 17.1 96.1 16.1C91.8 7.2 82.6 1 72 1C57.6 1 45.8 12.2 45.1 26.4C42.8 25.5 40.2 25 37.5 25C26.7 25 18 33.7 18 44.5C18 49.8 22.2 54 28 54Z"
        fill="white"
      />
    </svg>

    <svg
      className="absolute top-14 right-[5%] w-32 h-18 opacity-55 animate-float-cloud"
      style={{ animationDelay: '2s' }}
      viewBox="0 0 120 64"
      fill="none"
    >
      <path
        d="M28 54H94C104.5 54 113 45.5 113 35C113 25.2 105.6 17.1 96.1 16.1C91.8 7.2 82.6 1 72 1C57.6 1 45.8 12.2 45.1 26.4C42.8 25.5 40.2 25 37.5 25C26.7 25 18 33.7 18 44.5C18 49.8 22.2 54 28 54Z"
        fill="white"
      />
    </svg>

    <div className="absolute top-[12%] left-[15%] text-amber-300/70 animate-pulse">
      <Star size={24} fill="currentColor" />
    </div>
    <div className="absolute top-[22%] right-[14%] text-pink-300/60 animate-slow-bounce">
      <Sparkles size={26} />
    </div>
    <div
      className="absolute bottom-[22%] left-[8%] text-sky-300/60 animate-pulse"
      style={{ animationDelay: '1.2s' }}
    >
      <Star size={22} fill="currentColor" />
    </div>
  </div>
);

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<BottomTab>('challenge');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false);

  // 雲端卡池同步狀態（6 小時快取 + 台北時間顯示）
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string | null>(
    () => getCachedCloudCards()?.lastSyncedTaipei || null
  );
  const syncingRef = useRef(false);

  // 集中式魔法學院與精靈島共用狀態（持久化於 localStorage['magicAcademyState']）
  const [academyState, setAcademyState] = useState<MagicAcademyState>(() =>
    loadMagicAcademyState()
  );

  const commitAcademyState = useCallback(
    (updater: (prev: MagicAcademyState) => MagicAcademyState) => {
      setAcademyState(prev => {
        const next = updater(prev);
        return saveMagicAcademyState(next);
      });
    },
    []
  );

  const showTemporaryBanner = useCallback((msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => {
      setBannerNotice(prev => (prev === msg ? null : prev));
    }, 5500);
  }, []);

  // 背景或手動向 GAS 同步雲端卡池（優先 6 小時本地快取，強制刷新時立即抓最新清單）
  const syncCloudCardPool = useCallback(
    async (forceRefresh = false, silent = false) => {
      if (syncingRef.current) return;
      syncingRef.current = true;
      setIsSyncingCloud(true);

      try {
        const result = await fetchCloudCards(forceRefresh);

        if (result.lastSyncedTaipei) {
          setLastCloudSyncTime(result.lastSyncedTaipei);
        }

        if (result.cards.length > 0 || result.ok) {
          commitAcademyState(prev => ({
            ...prev,
            gachaCards: mergeCloudAndLocalCards(
              prev.gachaCards,
              result.cards,
              result.ok && !result.fromCache
            ),
          }));
        }

        if (!silent) {
          if (result.ok) {
            showTemporaryBanner(
              `🔄 同步完成！雲端共 ${result.cloudCount} 張卡片（台北時間 ${result.lastSyncedTaipei || '剛剛'}）`
            );
          } else {
            showTemporaryBanner(`⚠️ ${result.error || '雲端暫時無法連線，已使用本地卡池'}`);
          }
        }
      } finally {
        syncingRef.current = false;
        setIsSyncingCloud(false);
      }
    },
    [commitAcademyState, showTemporaryBanner]
  );

  // App 啟動時優先讀 6 小時快取，過期或無快取才背景向 GAS 同步
  useEffect(() => {
    syncCloudCardPool(false, true);
  }, [syncCloudCardPool]);

  // 進入「首飾盒」或「家長後台」時，檢查 6 小時快取是否過期並自動背景更新
  useEffect(() => {
    if (activeTab === 'jewelry' || activeTab === 'parent') {
      syncCloudCardPool(false, true);
    }
  }, [activeTab, syncCloudCardPool]);

  const handleUpdateEnergy = (newEnergy: number) => {
    commitAcademyState(prev => ({
      ...prev,
      energy: newEnergy,
    }));
  };

  const handleUpdateGachaCards = (cards: GachaCard[], drawnCard?: GachaCard) => {
    commitAcademyState(prev => ({
      ...prev,
      gachaCards: cards,
      gachaHistory: drawnCard
        ? appendGachaHistory(prev.gachaHistory, drawnCard)
        : prev.gachaHistory,
    }));
  };

  const handleUpdateRewardCards = (rewards: RewardCardItem[]) => {
    commitAcademyState(prev => ({
      ...prev,
      rewardCards: rewards,
    }));
  };

  const handleUpdateCustomQuestions = (questions: Grade2Question[]) => {
    commitAcademyState(prev => ({
      ...prev,
      customQuestions: questions,
    }));
  };

  const handleUpdateArtworks = (artworks: SavedArtwork[]) => {
    commitAcademyState(prev => ({
      ...prev,
      savedArtworks: artworks,
    }));
  };

  const handleUpdateProfile = (profile: PlayerProfile) => {
    commitAcademyState(prev => ({
      ...prev,
      playerProfile: profile,
    }));
  };

  const handleUpdatePet = (pet: CompanionPet) => {
    commitAcademyState(prev => ({
      ...prev,
      companionPet: pet,
    }));
  };

  const handleSpendCoins = (cost: number, itemLabel: string): boolean => {
    if (academyState.coins < cost) {
      showTemporaryBanner(`💡 學院獎金不足喔！購買「${itemLabel}」需要 ${cost} 枚星星幣 ✨`);
      return false;
    }
    commitAcademyState(prev => ({
      ...prev,
      coins: prev.coins - cost,
    }));
    showTemporaryBanner(`🏝️ 成功解鎖精靈島裝飾「${itemLabel}」！`);
    return true;
  };

  const bottomNavItems: {
    id: BottomTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[] = [
    {
      id: 'jewelry',
      label: '首飾盒',
      icon: <Gift size={22} />,
      badge: academyState.energy >= 100 ? '可抽獎' : undefined,
    },
    {
      id: 'challenge',
      label: '綜合挑戰',
      icon: <Compass size={22} />,
    },
    {
      id: 'appraiser',
      label: '鑑定師',
      icon: <Search size={22} />,
    },
    {
      id: 'canvas',
      label: '畫布',
      icon: <Palette size={22} />,
    },
    {
      id: 'parent',
      label: '家長',
      icon: <ShieldCheck size={22} />,
      badge: academyState.rewardCards.filter(r => r.pendingRedeem).length || undefined,
    },
  ];

  return (
    <div className="min-h-dvh w-full overflow-x-hidden overflow-y-auto px-4 pt-3 pb-28 flex flex-col items-center relative">
      <MagicBackground />

      {bannerNotice && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-amber-400 to-pink-500 text-white px-5 py-2.5 rounded-full font-black text-sm sm:text-base shadow-xl border-3 border-white animate-bounce max-w-[92vw] text-center">
          {bannerNotice}
        </div>
      )}

      {/* 主內容區（高內聚可複用元件架構，方便未來直接嵌入「3D 記帳精靈島」） */}
      <main className="w-full flex-1 flex flex-col items-center">
        {activeTab === 'jewelry' && (
          <JewelryBoxTab
            magicEnergy={academyState.energy}
            coins={academyState.coins}
            onUpdateEnergy={handleUpdateEnergy}
            gachaCards={academyState.gachaCards}
            gachaHistory={academyState.gachaHistory}
            onUpdateGachaCards={handleUpdateGachaCards}
            rewardCards={academyState.rewardCards}
            onUpdateRewardCards={handleUpdateRewardCards}
            onOpenCharacterModal={() => setIsCharacterModalOpen(true)}
            onShowBanner={showTemporaryBanner}
            isSyncingCloud={isSyncingCloud}
            lastCloudSyncTime={lastCloudSyncTime}
            onSyncCloudPool={() => syncCloudCardPool(true, false)}
          />
        )}

        {activeTab === 'challenge' && (
          <ClassroomQuizEngine
            magicEnergy={academyState.energy}
            coins={academyState.coins}
            playerProfile={academyState.playerProfile}
            companionPet={academyState.companionPet}
            wrongQuestionsCount={academyState.wrongQuestions.length}
            onCompleteRound={({ earnedEnergy, earnedCoins, earnedPetExp, wrongItems }) => {
              commitAcademyState(prev => ({
                ...prev,
                energy: prev.energy + earnedEnergy,
                coins: prev.coins + earnedCoins,
                answeredIds: getAnsweredIds(),
                wrongQuestions: upsertWrongQuestions(prev.wrongQuestions, wrongItems),
                companionPet: addCompanionExp(prev.companionPet, earnedPetExp),
              }));
            }}
            onCorrectMistake={({ questionId, earnedEnergy, earnedCoins, earnedPetExp }) => {
              commitAcademyState(prev => ({
                ...prev,
                energy: prev.energy + earnedEnergy,
                coins: prev.coins + earnedCoins,
                wrongQuestions: resolveWrongQuestion(prev.wrongQuestions, questionId),
                companionPet: addCompanionExp(prev.companionPet, earnedPetExp),
              }));
            }}
            onOpenJewelryBox={() => setActiveTab('jewelry')}
            onOpenCharacterModal={() => setIsCharacterModalOpen(true)}
            onShowBanner={showTemporaryBanner}
          />
        )}

        {activeTab === 'appraiser' && (
          <AppraiserTab
            magicEnergy={academyState.energy}
            onUpdateEnergy={newEnergy => {
              const delta = Math.max(0, newEnergy - academyState.energy);
              commitAcademyState(prev => ({
                ...prev,
                energy: newEnergy,
                coins: prev.coins + Math.round(delta * 0.5),
              }));
            }}
            savedArtworks={academyState.savedArtworks}
            onShowBanner={showTemporaryBanner}
          />
        )}

        {activeTab === 'canvas' && (
          <MagicCanvasTab
            savedArtworks={academyState.savedArtworks}
            onSaveArtworks={handleUpdateArtworks}
            onSendToAppraiser={() => setActiveTab('appraiser')}
            onShowBanner={showTemporaryBanner}
          />
        )}

        {activeTab === 'parent' && (
          <ParentAdminTab
            magicEnergy={academyState.energy}
            onUpdateEnergy={handleUpdateEnergy}
            gachaCards={academyState.gachaCards}
            onUpdateGachaCards={cards => handleUpdateGachaCards(cards)}
            rewardCards={academyState.rewardCards}
            onUpdateRewardCards={handleUpdateRewardCards}
            customQuestions={academyState.customQuestions}
            onUpdateCustomQuestions={handleUpdateCustomQuestions}
            onRefreshProgress={() => {
              commitAcademyState(prev => ({
                ...prev,
                answeredIds: getAnsweredIds(),
              }));
            }}
            onShowBanner={showTemporaryBanner}
            isSyncingCloud={isSyncingCloud}
            lastCloudSyncTime={lastCloudSyncTime}
            onSyncCloudPool={() => syncCloudCardPool(true, false)}
            onCloudSyncTimestampUpdate={setLastCloudSyncTime}
          />
        )}
      </main>

      {/* 我的角色換裝 ＆ 隨行精靈 ＆ 3D 精靈島裝飾商店彈窗 */}
      <PlayerCompanionModal
        isOpen={isCharacterModalOpen}
        onClose={() => setIsCharacterModalOpen(false)}
        playerProfile={academyState.playerProfile}
        companionPet={academyState.companionPet}
        coins={academyState.coins}
        onUpdateProfile={handleUpdateProfile}
        onUpdatePet={handleUpdatePet}
        onSpendCoins={handleSpendCoins}
      />

      {/* 固定在畫面最底部的 5 個分頁導覽列（首飾盒、綜合挑戰、鑑定師、畫布、家長） */}
      <nav
        aria-label="主功能導覽列"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t-3 border-pink-200 shadow-[0_-6px_20px_rgba(190,24,93,0.12)] px-2 py-1.5"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {bottomNavItems.map(item => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer select-none ${
                  isActive
                    ? 'bg-gradient-to-b from-pink-500 to-purple-600 text-white shadow-[0_4px_0_#9d174d] -translate-y-1 font-black'
                    : 'bg-slate-50/80 hover:bg-pink-50 text-slate-600 font-bold border border-slate-200/80'
                }`}
              >
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 right-1 px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-400 text-amber-950 border border-white shadow-xs">
                    {item.badge}
                  </span>
                )}
                <div className="shrink-0">{item.icon}</div>
                <span className="text-xs sm:text-sm tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default App;
