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
  WishCardRecord,
  WishSyncEvent,
} from './types';
import {
  loadMagicAcademyState,
  saveMagicAcademyState,
  upsertWrongQuestions,
  resolveWrongQuestion,
  addCompanionExp,
  appendGachaHistory,
  getParentPin,
} from './services/academyStateService';
import { getAnsweredIds } from './services/geminiService';
import {
  applySyncedCardIds,
  collectCustomUnlockedIds,
  ELF_ISLAND_ORIGINS,
  hasIslandTarget,
  isCloudCustomCard,
  loadPendingSyncedIds,
  parseCardSyncMessage,
  postToIsland,
  rememberIslandWindow,
  savePendingSyncedIds,
  shouldSendCollection,
} from './services/cardCollectionSync';
import {
  applyGrantWishCard,
  applyRedeemWishCard,
  applyUseWishCard,
  applyWishWalletMessage,
  enqueueWishEvents,
  isWishMigrationDone,
  loadWishHistoryRedeemed,
  loadWishOutbox,
  loadWishWalletCache,
  markWishMigrationDone,
  mergeWishHistoryRedeemed,
  mergeWishRecords,
  parseWishWalletMessage,
  planLegacyWishMigration,
  postWishEvents,
  saveWishHistoryRedeemed,
  saveWishOutbox,
  saveWishWalletCache,
} from './services/wishCardSync';
import {
  fetchCloudCards,
  getCachedCloudCards,
  mergeCloudAndLocalCards,
  compressImageToWebP,
  uploadCardToCloud,
  formatTaipeiTime,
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
  Lock,
  X,
  Delete,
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
  const [lastKidTab, setLastKidTab] = useState<Exclude<BottomTab, 'parent'>>('challenge');
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isCharacterModalOpen, setIsCharacterModalOpen] = useState(false);
  const [appraiserDraftArtwork, setAppraiserDraftArtwork] = useState<SavedArtwork | null>(null);

  // 家長後台隱藏入口與密碼鎖狀態
  const [isParentPinModalOpen, setIsParentPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const cornerTapCountRef = useRef(0);
  const cornerTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cornerLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cornerLongPressTriggeredRef = useRef(false);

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

  const academyStateRef = useRef(academyState);
  academyStateRef.current = academyState;

  // 願望卡券包（wish-sync v1）：帳本在精靈島端，本機只留快取與未 ack 事件。
  // 願望卡只能精靈島混抽抽到；使用/核銷/遷移/家長發放先樂觀更新再送島上。
  const [wishRecords, setWishRecords] = useState<WishCardRecord[]>(() =>
    loadWishWalletCache()
  );
  const wishRecordsRef = useRef(wishRecords);
  const [wishHistoryRedeemed, setWishHistoryRedeemed] = useState<
    Record<string, number>
  >(() => loadWishHistoryRedeemed());
  const [wishSynced, setWishSynced] = useState(false);

  const commitWishRecords = useCallback((next: WishCardRecord[]) => {
    wishRecordsRef.current = next;
    setWishRecords(next);
    saveWishWalletCache(next);
  }, []);

  const enqueueAndPostWishEvents = useCallback((events: WishSyncEvent[]) => {
    if (events.length === 0) return;
    saveWishOutbox(enqueueWishEvents(loadWishOutbox(), events));
    postWishEvents(events);
  }, []);

  const resendWishOutbox = useCallback(() => {
    postWishEvents(loadWishOutbox());
  }, []);

  const handleUseWishCard = useCallback(
    (templateId: string) => {
      const result = applyUseWishCard(wishRecordsRef.current, templateId);
      if (!result) return;
      commitWishRecords(result.records);
      enqueueAndPostWishEvents([result.event]);
    },
    [commitWishRecords, enqueueAndPostWishEvents]
  );

  const handleRedeemWishCard = useCallback(
    (recordId: string) => {
      const result = applyRedeemWishCard(wishRecordsRef.current, recordId);
      if (!result) return;
      commitWishRecords(result.records);
      enqueueAndPostWishEvents([result.event]);
    },
    [commitWishRecords, enqueueAndPostWishEvents]
  );

  const handleGrantWishCard = useCallback(
    (definition: { templateId: string; name: string; emoji: string }) => {
      const result = applyGrantWishCard(wishRecordsRef.current, definition);
      commitWishRecords(result.records);
      enqueueAndPostWishEvents([result.event]);
    },
    [commitWishRecords, enqueueAndPostWishEvents]
  );

  // 舊能量兌換獎勵卡一次性遷移為願望卡（冪等：旗標 + deterministic eventId）。
  // 未 ack 前本機快取先顯示遷移張數；事件進 outbox 等島上 wallet ack。
  const wishMigrationRanRef = useRef(false);
  useEffect(() => {
    if (wishMigrationRanRef.current) return;
    wishMigrationRanRef.current = true;
    if (!isWishMigrationDone()) {
      const plan = planLegacyWishMigration(
        academyStateRef.current.rewardCards
      );
      commitWishRecords(mergeWishRecords(wishRecordsRef.current, plan.records));
      const history = mergeWishHistoryRedeemed(
        loadWishHistoryRedeemed(),
        plan.historyRedeemed
      );
      saveWishHistoryRedeemed(history);
      setWishHistoryRedeemed(history);
      saveWishOutbox(enqueueWishEvents(loadWishOutbox(), plan.events));
      markWishMigrationDone();
    }
    // 開啟時把所有未 ack 事件送島上（opener 或已記住的島上視窗）。
    resendWishOutbox();
  }, [commitWishRecords, resendWishOutbox]);

  // 精靈島收藏同步：共用帳本在島上 Firebase 存檔，教室只交換自製卡 ID。
  // 島上已知收藏與上次送出的收藏，用來判斷要不要再送、避免訊息迴圈。
  const islandKnownIdsRef = useRef<string[]>([]);
  const lastSentIdsKeyRef = useRef('');

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!ELF_ISLAND_ORIGINS.has(event.origin)) return;
      // 願望卡 wallet：島上紀錄為權威，ack 掉的事件離開 outbox，
      // 未 ack 的重套樂觀顯示後再重送（島上以 eventId 去重）。
      const wallet = parseWishWalletMessage(event.data);
      if (wallet) {
        rememberIslandWindow(event.source, event.origin);
        const applied = applyWishWalletMessage(wallet, loadWishOutbox());
        commitWishRecords(applied.records);
        saveWishOutbox(applied.outbox);
        setWishSynced(true);
        postWishEvents(applied.outbox);
        return;
      }
      const message = parseCardSyncMessage(event.data);
      if (!message || message.source !== 'island' || message.kind !== 'collection') {
        return;
      }
      // 記住島上視窗本身，之後都回覆這個視窗，不依賴 opener。
      rememberIslandWindow(event.source, event.origin);
      // 島上握手訊息到達時，重送願望卡 outbox 全部未 ack 事件。
      resendWishOutbox();
      savePendingSyncedIds(message.collectedCardIds);
      const localIds = collectCustomUnlockedIds(
        academyStateRef.current.gachaCards
      );
      commitAcademyState(prev => ({
        ...prev,
        gachaCards: applySyncedCardIds(prev.gachaCards, message.collectedCardIds),
      }));
      const union = Array.from(
        new Set([...localIds, ...message.collectedCardIds])
      );
      islandKnownIdsRef.current = union;
      // 本機有島上還不知道的收藏（例如寶可夢11）才回傳，避免訊息迴圈。
      if (shouldSendCollection(localIds, message.collectedCardIds)) {
        lastSentIdsKeyRef.current = [...union].sort().join(',');
        postToIsland('collection', union);
      }
    };
    window.addEventListener('message', onMessage);
    // ready 直接帶本機自製收藏，島上收到就會聯集合併，
    // 不必等後續 collection 訊息，時序錯過也不會斷。
    postToIsland(
      'ready',
      collectCustomUnlockedIds(academyStateRef.current.gachaCards)
    );
    return () => window.removeEventListener('message', onMessage);
  }, [commitAcademyState, commitWishRecords, resendWishOutbox]);

  // 卡池雲端清單較晚載入時，把先收到的同步 ID 補套用到首飾盒。
  useEffect(() => {
    const pending = loadPendingSyncedIds();
    if (pending.length === 0) return;
    const applied = applySyncedCardIds(academyState.gachaCards, pending);
    if (applied !== academyState.gachaCards) {
      commitAcademyState(prev => ({
        ...prev,
        gachaCards: applySyncedCardIds(prev.gachaCards, pending),
      }));
    }
  }, [academyState.gachaCards, commitAcademyState]);

  // 卡池雲端合併或抽卡讓收藏變化後，若已知島上視窗就主動送最新收藏；
  // 與島上已知或上次送出的相同就不送，避免訊息迴圈。
  useEffect(() => {
    if (!hasIslandTarget()) return;
    const localIds = collectCustomUnlockedIds(academyState.gachaCards);
    const key = [...localIds].sort().join(',');
    if (!key || key === lastSentIdsKeyRef.current) return;
    if (!shouldSendCollection(localIds, islandKnownIdsRef.current)) return;
    lastSentIdsKeyRef.current = key;
    postToIsland('collection', localIds);
  }, [academyState.gachaCards]);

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

  // 清理角落隱藏入口計時器
  useEffect(() => {
    return () => {
      if (cornerTapTimerRef.current) clearTimeout(cornerTapTimerRef.current);
      if (cornerLongPressTimerRef.current) clearTimeout(cornerLongPressTimerRef.current);
    };
  }, []);

  const openParentPinModal = useCallback(() => {
    if (activeTab === 'parent') return;
    setPinInput('');
    setPinError(null);
    setIsParentPinModalOpen(true);
  }, [activeTab]);

  const closeParentPinModal = useCallback(() => {
    setIsParentPinModalOpen(false);
    setPinInput('');
    setPinError(null);
  }, []);

  // 按 ESC 關閉家長密碼鎖彈窗
  useEffect(() => {
    if (!isParentPinModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeParentPinModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isParentPinModalOpen, closeParentPinModal]);

  const handleVerifyParentPin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const expectedPin = getParentPin();
    if (pinInput.trim() === expectedPin) {
      if (activeTab !== 'parent') {
        setLastKidTab(activeTab);
      }
      setActiveTab('parent');
      closeParentPinModal();
      showTemporaryBanner('🔐 驗證成功，已進入家長魔法管理後台！');
    } else {
      setPinError('密碼不正確喔！請重新輸入');
      setPinInput('');
    }
  };

  const clearCornerLongPress = () => {
    if (cornerLongPressTimerRef.current) {
      clearTimeout(cornerLongPressTimerRef.current);
      cornerLongPressTimerRef.current = null;
    }
  };

  const handleCornerPointerDown = () => {
    cornerLongPressTriggeredRef.current = false;
    clearCornerLongPress();
    cornerLongPressTimerRef.current = setTimeout(() => {
      cornerLongPressTriggeredRef.current = true;
      cornerTapCountRef.current = 0;
      if (cornerTapTimerRef.current) {
        clearTimeout(cornerTapTimerRef.current);
        cornerTapTimerRef.current = null;
      }
      openParentPinModal();
    }, 2000);
  };

  const handleCornerClick = () => {
    if (cornerLongPressTriggeredRef.current) {
      cornerLongPressTriggeredRef.current = false;
      return;
    }
    cornerTapCountRef.current += 1;
    if (cornerTapTimerRef.current) clearTimeout(cornerTapTimerRef.current);
    if (cornerTapCountRef.current >= 5) {
      cornerTapCountRef.current = 0;
      cornerTapTimerRef.current = null;
      openParentPinModal();
      return;
    }
    cornerTapTimerRef.current = setTimeout(() => {
      cornerTapCountRef.current = 0;
      cornerTapTimerRef.current = null;
    }, 2500);
  };

  const handleSelectKidTab = (tabId: Exclude<BottomTab, 'parent'>) => {
    setLastKidTab(tabId);
    setActiveTab(tabId);
  };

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
    // 教室抽到自製卡時即時同步回精靈島卡冊（系統預設卡不送）。
    if (drawnCard && isCloudCustomCard(drawnCard)) {
      postToIsland('collection', collectCustomUnlockedIds(cards));
    }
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

  // 畫布 / 鑑定師送交家長審核：自動 Canvas 壓縮 WebP(<=600px, 0.8) 並以 approved: false 存入本地與上傳 GAS
  const handleSubmitCardForParentReview = useCallback(
    async (payload: {
      title: string;
      imageDataUrl: string;
      description?: string;
      rarity?: 'SSR' | 'SR' | 'R';
      emoji?: string;
      source: 'canvas' | 'appraiser';
    }): Promise<boolean> => {
      try {
        const cleanTitle =
          payload.title.trim() ||
          (payload.source === 'canvas' ? '雨晨的魔法畫作卡' : '雨晨的魔法鑑定寶物');
        const compressedWebP = await compressImageToWebP(payload.imageDataUrl, 600, 0.8);
        const cardId = `pending_${payload.source}_${Date.now()}`;
        const rarity = payload.rarity || 'SSR';
        const emoji = payload.emoji || (payload.source === 'canvas' ? '🎨' : '🔮');
        const description =
          payload.description?.trim() ||
          (payload.source === 'canvas'
            ? '雨晨在魔法畫布親手創作的專屬紀念卡 ✨'
            : '通過露娜老師魔法鑑定的專屬閃亮寶物卡 ✨');

        const uploadRes = await uploadCardToCloud({
          id: cardId,
          title: cleanTitle,
          rarity,
          series: 'custom',
          emoji,
          description,
          approved: false,
          imageBase64: compressedWebP,
        });

        const pendingCard: GachaCard =
          uploadRes.ok && uploadRes.card
            ? {
                ...uploadRes.card,
                approved: false,
                isCloudSynced: true,
              }
            : {
                id: cardId,
                title: cleanTitle,
                series: 'custom',
                rarity,
                imageUrl: compressedWebP,
                emoji,
                description,
                approved: false,
                unlocked: false,
                unlockedCount: 0,
                isCloudSynced: false,
                updatedAt: new Date().toISOString(),
              };

        commitAcademyState(prev => ({
          ...prev,
          gachaCards: [pendingCard, ...prev.gachaCards],
        }));

        if (uploadRes.ok) {
          setLastCloudSyncTime(formatTaipeiTime(Date.now()));
          showTemporaryBanner(
            `✨ 「${cleanTitle}」已送交家長審核並同步雲端！爸媽通過後就會加入抽獎池 🎁`
          );
        } else {
          showTemporaryBanner(
            `✨ 「${cleanTitle}」已送交家長審核（離線先存本機）！爸媽通過後就會加入抽獎池 🎁`
          );
        }

        return true;
      } catch (err) {
        console.error('Submit artwork for parent review failed:', err);
        showTemporaryBanner('⚠️ 圖片處理發生小插曲，請再試一次喔！');
        return false;
      }
    },
    [commitAcademyState, showTemporaryBanner]
  );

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
    id: Exclude<BottomTab, 'parent'>;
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
  ];

  return (
    <div
      className={`min-h-dvh w-full overflow-x-hidden overflow-y-auto px-4 pt-3 ${
        activeTab === 'parent' ? 'pb-12' : 'pb-28'
      } flex flex-col items-center relative`}
    >
      <MagicBackground />

      {/* 畫面左上角低調隱藏的家長入口（任何分頁皆可連點 5 下或長按 2 秒開啟密碼鎖） */}
      {activeTab !== 'parent' && (
        <button
          type="button"
          aria-label="家長隱藏入口"
          onClick={handleCornerClick}
          onPointerDown={handleCornerPointerDown}
          onPointerUp={clearCornerLongPress}
          onPointerLeave={clearCornerLongPress}
          onPointerCancel={clearCornerLongPress}
          onContextMenu={e => e.preventDefault()}
          className="fixed top-1.5 left-1.5 z-30 w-10 h-10 rounded-full opacity-0 active:opacity-20 bg-purple-300 select-none touch-manipulation"
        />
      )}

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
            wishRecords={wishRecords}
            wishHistoryRedeemed={wishHistoryRedeemed}
            wishSynced={wishSynced}
            onUseWishCard={handleUseWishCard}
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
            onCompleteRound={({ earnedEnergy, earnedCoins, earnedPetExp, wrongItems, correctIds }) => {
              commitAcademyState(prev => ({
                ...prev,
                energy: prev.energy + earnedEnergy,
                coins: prev.coins + earnedCoins,
                answeredIds: getAnsweredIds(),
                // 本輪答錯的記入錯題本（帶時間/輪次供間隔重出）；
                // 到期重出且答對的錯題移出錯題本。
                wrongQuestions: correctIds.reduce(
                  (list, id) => resolveWrongQuestion(list, id),
                  upsertWrongQuestions(prev.wrongQuestions, wrongItems)
                ),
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
            onOpenJewelryBox={() => handleSelectKidTab('jewelry')}
            onOpenCharacterModal={() => setIsCharacterModalOpen(true)}
            onTriggerParentGate={openParentPinModal}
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
            initialArtwork={appraiserDraftArtwork}
            onSubmitForParentReview={handleSubmitCardForParentReview}
            onShowBanner={showTemporaryBanner}
          />
        )}

        {activeTab === 'canvas' && (
          <MagicCanvasTab
            savedArtworks={academyState.savedArtworks}
            onSaveArtworks={handleUpdateArtworks}
            onSendToAppraiser={art => {
              if (art) setAppraiserDraftArtwork(art);
              handleSelectKidTab('appraiser');
            }}
            onSubmitForParentReview={handleSubmitCardForParentReview}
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
            wishRecords={wishRecords}
            wishHistoryRedeemed={wishHistoryRedeemed}
            onRedeemWishCard={handleRedeemWishCard}
            onGrantWishCard={handleGrantWishCard}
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
            onExitParentMode={() => setActiveTab(lastKidTab)}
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

      {/* 家長後台驗證密碼彈窗 */}
      {isParentPinModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeParentPinModal}
        >
          <div
            className="w-full max-w-sm toy-card-3d rounded-[2rem] p-5 sm:p-6 bg-white relative space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeParentPinModal}
              aria-label="關閉密碼驗證框"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={18} />
            </button>

            <div className="flex flex-col items-center text-center space-y-2 pt-1">
              <div
                className="toy-icon-base w-14 h-14 flex items-center justify-center bg-gradient-to-b from-emerald-400 to-teal-600"
                style={{ '--toy-shadow': '#0f766e' } as React.CSSProperties}
              >
                <Lock className="text-white" size={26} />
              </div>
              <h3 className="text-xl font-black text-slate-800 flex items-center gap-1.5">
                <ShieldCheck size={20} className="text-teal-600" />
                <span>家長後台驗證</span>
              </h3>
              <p className="text-xs font-bold text-slate-500">
                請輸入家長密碼以進入管理後台（預設密碼 0403）
              </p>
            </div>

            <form onSubmit={handleVerifyParentPin} className="space-y-3.5">
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                maxLength={12}
                value={pinInput}
                onChange={e => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError(null);
                }}
                placeholder="請輸入家長密碼"
                className="w-full px-4 py-3 rounded-2xl border-3 border-teal-200 focus:border-teal-500 focus:outline-none text-center text-2xl font-black tracking-[0.4em] text-slate-800 bg-teal-50/40"
              />

              {pinError && (
                <p className="text-center text-xs font-black text-rose-600 bg-rose-50 border border-rose-200 rounded-xl py-1.5 px-3">
                  ⚠️ {pinError}
                </p>
              )}

              {/* 適合平板與手機點擊的數字鍵盤 */}
              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      if (pinInput.length < 12) {
                        setPinInput(prev => prev + num);
                        if (pinError) setPinError(null);
                      }
                    }}
                    className="py-2.5 rounded-2xl bg-slate-100 hover:bg-teal-50 active:translate-y-0.5 text-slate-800 font-black text-lg border-2 border-slate-200 shadow-[0_3px_0_#cbd5e1] cursor-pointer transition-all"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPinInput('');
                    setPinError(null);
                  }}
                  className="py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 active:translate-y-0.5 text-rose-700 font-black text-sm border-2 border-rose-200 shadow-[0_3px_0_#fecdd3] cursor-pointer transition-all"
                >
                  清除
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (pinInput.length < 12) {
                      setPinInput(prev => prev + '0');
                      if (pinError) setPinError(null);
                    }
                  }}
                  className="py-2.5 rounded-2xl bg-slate-100 hover:bg-teal-50 active:translate-y-0.5 text-slate-800 font-black text-lg border-2 border-slate-200 shadow-[0_3px_0_#cbd5e1] cursor-pointer transition-all"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setPinInput(prev => prev.slice(0, -1))}
                  aria-label="退格刪除"
                  className="py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 active:translate-y-0.5 text-amber-800 font-black text-sm border-2 border-amber-200 shadow-[0_3px_0_#fde68a] flex items-center justify-center cursor-pointer transition-all"
                >
                  <Delete size={18} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={closeParentPinModal}
                  className="py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-sm cursor-pointer transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="toy-btn-primary text-white py-3 rounded-2xl font-black text-sm cursor-pointer"
                >
                  確認進入
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 固定在畫面最底部的 4 個小朋友分頁導覽列（首飾盒、綜合挑戰、鑑定師、畫布） */}
      {activeTab !== 'parent' && (
        <nav
          aria-label="主功能導覽列"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t-3 border-pink-200 shadow-[0_-6px_20px_rgba(190,24,93,0.12)] px-2 py-1.5"
        >
          <div className="max-w-3xl mx-auto grid grid-cols-4 gap-2 sm:gap-3">
            {bottomNavItems.map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectKidTab(item.id)}
                  className={`relative py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer select-none ${
                    isActive
                      ? 'bg-gradient-to-b from-pink-500 to-purple-600 text-white shadow-[0_4px_0_#9d174d] -translate-y-1 font-black'
                      : 'bg-slate-50/80 hover:bg-pink-50 text-slate-600 font-bold border border-slate-200/80'
                  }`}
                >
                  {item.badge !== undefined && (
                    <span className="absolute -top-1.5 right-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-400 text-amber-950 border border-white shadow-xs">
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
      )}
    </div>
  );
};

export default App;
