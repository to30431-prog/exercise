import React, { useState, useRef } from 'react';
import {
  GachaCard,
  Grade2Question,
  RewardCardItem,
  WishCardRecord,
} from '../types';
import {
  isWishCatalogTemplate,
  LEGACY_REWARD_TEMPLATE_MAP,
  WISH_CARD_CATALOG,
} from '../services/wishCardCatalog';
import { countWishByTemplate } from '../services/wishCardSync';
import { GRADE2_QUESTIONS, SUBJECT_NAMES } from '../src/data/grade2Questions';
import { ANSWERED_IDS_KEY } from '../services/geminiService';
import { getParentPin, setParentPin } from '../services/academyStateService';
import { isAiTtsEnabled, setAiTtsEnabled } from '../src/services/speechService';
import {
  compressImageToWebP,
  uploadCardToCloud,
  toggleCloudCardApprove,
  deleteCloudCard,
  formatTaipeiTime,
} from '../src/services/cloudCardService';
import {
  ShieldCheck,
  ImagePlus,
  BookOpen,
  CheckSquare,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Gem,
  RotateCcw,
  RefreshCw,
  CloudUpload,
  Loader2,
  Cloud,
  Smartphone,
  ArrowLeft,
  KeyRound,
  Volume2,
} from 'lucide-react';

interface ParentAdminTabProps {
  magicEnergy: number;
  onUpdateEnergy: (newEnergy: number) => void;
  gachaCards: GachaCard[];
  onUpdateGachaCards: (cards: GachaCard[]) => void;
  rewardCards: RewardCardItem[]; // 家長自訂願望定義（內建五種已遷移為願望卡）
  onUpdateRewardCards: (rewards: RewardCardItem[]) => void;
  wishRecords: WishCardRecord[];
  wishHistoryRedeemed: Record<string, number>;
  onRedeemWishCard: (recordId: string) => void;
  onGrantWishCard: (definition: {
    templateId: string;
    name: string;
    emoji: string;
  }) => void;
  customQuestions: Grade2Question[];
  onUpdateCustomQuestions: (questions: Grade2Question[]) => void;
  onRefreshProgress: () => void;
  onShowBanner: (msg: string) => void;
  isSyncingCloud: boolean;
  lastCloudSyncTime: string | null;
  onSyncCloudPool: () => void;
  onCloudSyncTimestampUpdate: (taipeiTime: string) => void;
  onExitParentMode: () => void;
}

const ParentAdminTab: React.FC<ParentAdminTabProps> = ({
  magicEnergy,
  onUpdateEnergy,
  gachaCards,
  onUpdateGachaCards,
  rewardCards,
  onUpdateRewardCards,
  wishRecords,
  wishHistoryRedeemed,
  onRedeemWishCard,
  onGrantWishCard,
  customQuestions,
  onUpdateCustomQuestions,
  onRefreshProgress,
  onShowBanner,
  isSyncingCloud,
  lastCloudSyncTime,
  onSyncCloudPool,
  onCloudSyncTimestampUpdate,
  onExitParentMode,
}) => {
  const [section, setSection] = useState<'cards' | 'questions' | 'rewards'>('cards');
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [newPinValue, setNewPinValue] = useState('');
  const [confirmPinValue, setConfirmPinValue] = useState('');
  const [currentPinPreview, setCurrentPinPreview] = useState(() => getParentPin());
  const [aiTtsOn, setAiTtsOn] = useState(() => isAiTtsEnabled());
  const batchInputRef = useRef<HTMLInputElement>(null);
  const singlePhotoInputRef = useRef<HTMLInputElement>(null);

  // 雲端序列上傳進度狀態
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [isUploadingCloud, setIsUploadingCloud] = useState(false);

  // 新增單張卡片表單（支援選填照片壓縮上傳）
  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardEmoji, setNewCardEmoji] = useState('😈');
  const [newCardRarity, setNewCardRarity] = useState<'SSR' | 'SR' | 'R'>('SSR');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [singlePhotoFile, setSinglePhotoFile] = useState<File | null>(null);

  // 新增題庫表單
  const [qSubject, setQSubject] = useState<'chinese' | 'math' | 'life' | 'english' | 'logic' | 'minnan'>('math');
  const [qTopic, setQTopic] = useState('家長自訂特訓');
  const [qText, setQText] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qOpt4, setQOpt4] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [filterSubject, setFilterSubject] = useState<'all' | 'chinese' | 'math' | 'life' | 'english' | 'logic' | 'minnan'>('all');

  // 新增獎勵表單
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardEmoji, setNewRewardEmoji] = useState('🎁');

  // 區分「待審核卡片」與「已審核抽獎卡片」
  const pendingReviewCards = gachaCards.filter(c => c.approved === false);
  const approvedCards = gachaCards.filter(c => c.approved === true);

  // 找出目前瀏覽器中尚未同步至雲端硬碟的本地照片卡片（含待審核與已審核）
  const unsyncedLocalCards = gachaCards.filter(
    c => !c.isCloudSynced && Boolean(c.imageUrl)
  );

  // 1. 批次新增照片：前端 Canvas 自動縮放<=600px 轉 WebP(<=80KB)，逐張序列上傳至 GAS 雲端硬碟
  const handleBatchUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList: File[] = Array.from(files);
    setIsUploadingCloud(true);
    let currentCards = [...gachaCards];
    let cloudSuccessCount = 0;
    let localFallbackCount = 0;

    try {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || `驚喜照片卡 #${currentCards.length + 1}`;
        setUploadProgressText(`正在壓縮 WebP 並序列上傳至雲端 (${i + 1} / ${fileList.length})：${baseName}`);

        try {
          const compressedWebP = await compressImageToWebP(file);
          const cardId = `custom_card_${Date.now()}_${i}`;

          const uploadRes = await uploadCardToCloud({
            id: cardId,
            title: baseName,
            rarity: 'SSR',
            series: 'custom',
            emoji: '📸',
            description: '爸媽專屬上傳的驚喜紀念收藏卡 ✨',
            approved: true,
            imageBase64: compressedWebP,
          });

          const finalCard: GachaCard =
            uploadRes.ok && uploadRes.card
              ? uploadRes.card
              : {
                  id: cardId,
                  title: baseName,
                  series: 'custom',
                  rarity: 'SSR',
                  imageUrl: compressedWebP,
                  emoji: '📸',
                  description: '爸媽專屬上傳的驚喜紀念收藏卡 ✨',
                  approved: true,
                  unlocked: false,
                  unlockedCount: 0,
                  isCloudSynced: false,
                };

          if (uploadRes.ok) {
            cloudSuccessCount += 1;
          } else {
            localFallbackCount += 1;
          }

          currentCards = [finalCard, ...currentCards];
          onUpdateGachaCards(currentCards);
        } catch (err) {
          console.error(`壓縮或上傳 ${baseName} 失敗:`, err);
          localFallbackCount += 1;
        }
      }

      if (cloudSuccessCount > 0) {
        onCloudSyncTimestampUpdate(formatTaipeiTime(Date.now()));
      }

      if (localFallbackCount === 0) {
        onShowBanner(`☁️ 已將 ${cloudSuccessCount} 張 WebP 照片序列上傳至雲端硬碟！雨晨手機即可同步抽卡 ✨`);
      } else if (cloudSuccessCount > 0) {
        onShowBanner(
          `☁️ 雲端上傳成功 ${cloudSuccessCount} 張，另有 ${localFallbackCount} 張先保存在本機（可按一鍵同步重試）`
        );
      } else {
        onShowBanner(
          `📱 雲端暫時無法連線，已先將 ${localFallbackCount} 張壓縮卡片保存在本機，稍後可點「一鍵同步到雲端」`
        );
      }
    } finally {
      setIsUploadingCloud(false);
      setUploadProgressText(null);
      if (batchInputRef.current) batchInputRef.current.value = '';
    }
  };

  // 一鍵把瀏覽器內尚未同步到雲端的本地已審核照片卡片（例如星葉喵1～8）壓縮並序列推送到 Google Drive
  const handleSyncLocalCardsToCloud = async () => {
    if (unsyncedLocalCards.length === 0) {
      onShowBanner('✅ 所有本地已審核照片卡片都已經同步至雲端硬碟囉！');
      return;
    }

    setIsUploadingCloud(true);
    let currentCards = [...gachaCards];
    let successCount = 0;
    let failCount = 0;

    try {
      for (let i = 0; i < unsyncedLocalCards.length; i++) {
        const localCard = unsyncedLocalCards[i];
        setUploadProgressText(
          `☁️ 正在壓縮並同步本地卡片 (${i + 1} / ${unsyncedLocalCards.length})：${localCard.title}`
        );

        try {
          const compressedWebP = localCard.imageUrl
            ? await compressImageToWebP(localCard.imageUrl)
            : '';

          if (!compressedWebP) {
            failCount += 1;
            continue;
          }

          const uploadRes = await uploadCardToCloud({
            id: localCard.id,
            title: localCard.title,
            rarity: localCard.rarity,
            series: localCard.series || 'custom',
            emoji: localCard.emoji || '📸',
            description: localCard.description || '爸媽專屬上傳的驚喜紀念收藏卡 ✨',
            approved: localCard.approved,
            imageBase64: compressedWebP,
          });

          if (uploadRes.ok && uploadRes.card) {
            successCount += 1;
            const syncedCard: GachaCard = {
              ...localCard,
              id: uploadRes.card.id || localCard.id,
              imageUrl: uploadRes.card.imageUrl || compressedWebP,
              cloudFileId: uploadRes.card.cloudFileId,
              isCloudSynced: true,
              updatedAt: uploadRes.card.updatedAt,
            };
            currentCards = currentCards.map(c => (c.id === localCard.id ? syncedCard : c));
            onUpdateGachaCards(currentCards);
          } else {
            failCount += 1;
          }
        } catch (err) {
          console.error(`同步本地卡片 ${localCard.title} 失敗:`, err);
          failCount += 1;
        }
      }

      if (successCount > 0) {
        onCloudSyncTimestampUpdate(formatTaipeiTime(Date.now()));
      }

      if (failCount === 0) {
        onShowBanner(`🎉 太棒了！已將 ${successCount} 張本地卡片全部壓縮同步至雲端硬碟！`);
      } else {
        onShowBanner(
          `☁️ 同步完成：成功 ${successCount} 張，失敗 ${failCount} 張（失敗卡片仍保留於本機，可稍後再試）`
        );
      }
    } finally {
      setIsUploadingCloud(false);
      setUploadProgressText(null);
    }
  };

  // 單張新增卡片（若有選取照片則自動壓縮為 WebP 並同步至 GAS）
  const handleAddSingleCard = async () => {
    const cleanTitle =
      newCardTitle.trim() ||
      (singlePhotoFile ? singlePhotoFile.name.replace(/\.[^/.]+$/, '').trim() : '');

    if (!cleanTitle) {
      onShowBanner('💡 請輸入卡片名稱或選擇一張照片喔！');
      return;
    }

    if (singlePhotoFile) {
      setIsUploadingCloud(true);
      setUploadProgressText(`正在壓縮 WebP 並上傳單張卡片：${cleanTitle}`);
      try {
        const compressedWebP = await compressImageToWebP(singlePhotoFile);
        const cardId = `custom_card_${Date.now()}`;
        const uploadRes = await uploadCardToCloud({
          id: cardId,
          title: cleanTitle,
          rarity: newCardRarity,
          series: 'custom',
          emoji: newCardEmoji || '📸',
          description: newCardDesc.trim() || '家長後台單張上傳的驚喜卡片 ✨',
          approved: true,
          imageBase64: compressedWebP,
        });

        const finalCard: GachaCard =
          uploadRes.ok && uploadRes.card
            ? uploadRes.card
            : {
                id: cardId,
                title: cleanTitle,
                series: 'custom',
                rarity: newCardRarity,
                imageUrl: compressedWebP,
                emoji: newCardEmoji || '📸',
                description: newCardDesc.trim() || '家長後台單張上傳的驚喜卡片 ✨',
                approved: true,
                unlocked: false,
                unlockedCount: 0,
                isCloudSynced: false,
              };

        onUpdateGachaCards([finalCard, ...gachaCards]);
        if (uploadRes.ok) {
          onCloudSyncTimestampUpdate(formatTaipeiTime(Date.now()));
          onShowBanner(`☁️ 已壓縮並上傳「${finalCard.title}」至雲端硬碟抽獎池！`);
        } else {
          onShowBanner(`📱 「${finalCard.title}」已先保存在本機（${uploadRes.error || '稍後可一鍵同步'}）`);
        }
      } finally {
        setIsUploadingCloud(false);
        setUploadProgressText(null);
        setNewCardTitle('');
        setNewCardDesc('');
        setSinglePhotoFile(null);
        if (singlePhotoInputRef.current) singlePhotoInputRef.current.value = '';
      }
      return;
    }

    const card: GachaCard = {
      id: `card_${Date.now()}`,
      title: cleanTitle,
      series: 'kuromi',
      rarity: newCardRarity,
      emoji: newCardEmoji || '😈',
      description: newCardDesc.trim() || '家長後台新增的特別獎勵卡片 ✨',
      approved: true,
      unlocked: false,
      unlockedCount: 0,
      isCloudSynced: false,
    };
    onUpdateGachaCards([card, ...gachaCards]);
    setNewCardTitle('');
    setNewCardDesc('');
    onShowBanner(`✨ 已新增卡片「${card.title}」並排入首飾盒抽獎池！`);
  };

  // 切換已審核狀態（通過審核 / 停用），同步通知 GAS toggleApprove；若為離線待審照片卡則在通過時補上傳至雲端
  const handleToggleApproveCard = async (id: string) => {
    const target = gachaCards.find(c => c.id === id);
    if (!target) return;
    const nextApproved = !target.approved;

    const updated = gachaCards.map(c => (c.id === id ? { ...c, approved: nextApproved } : c));
    onUpdateGachaCards(updated);

    if (target.isCloudSynced || target.cloudFileId) {
      const res = await toggleCloudCardApprove(target, nextApproved);
      if (res.ok) {
        onShowBanner(
          nextApproved
            ? `🎉 已通過審核並同步雲端！「${target.title}」已正式加入雨晨的抽獎池！`
            : `☁️ 已將雲端「${target.title}」改回待審核／停用狀態`
        );
      } else if (res.error) {
        onShowBanner(`⚠️ ${res.error}`);
      }
      return;
    }

    // 若是離線時由畫布/鑑定師送審的本地照片卡，通過審核時自動壓縮並補推上 Google Drive 雲端
    if (nextApproved && target.imageUrl) {
      try {
        const compressedWebP = await compressImageToWebP(target.imageUrl);
        const uploadRes = await uploadCardToCloud({
          id: target.id,
          title: target.title,
          rarity: target.rarity,
          series: target.series || 'custom',
          emoji: target.emoji || '🎨',
          description: target.description || '雨晨親手創作並通過審核的專屬紀念卡 ✨',
          approved: true,
          imageBase64: compressedWebP,
        });
        if (uploadRes.ok && uploadRes.card) {
          onUpdateGachaCards(
            updated.map(c =>
              c.id === target.id
                ? {
                    ...c,
                    id: uploadRes.card?.id || c.id,
                    imageUrl: uploadRes.card?.imageUrl || compressedWebP,
                    cloudFileId: uploadRes.card?.cloudFileId,
                    isCloudSynced: true,
                    approved: true,
                  }
                : c
            )
          );
          onCloudSyncTimestampUpdate(formatTaipeiTime(Date.now()));
          onShowBanner(`🎉 已通過審核並同步至 Google Drive！「${target.title}」正式加入抽獎池！`);
          return;
        }
      } catch {
        // 離線降級：已先在本機通過審核
      }
    }

    onShowBanner(
      nextApproved
        ? `🎉 已通過審核！「${target.title}」已正式加入雨晨的抽獎池！`
        : `⏳ 已將「${target.title}」移回待審核清單`
    );
  };

  // 刪除卡片並同步通知 GAS delete
  const handleDeleteCard = async (id: string) => {
    const target = gachaCards.find(c => c.id === id);
    onUpdateGachaCards(gachaCards.filter(c => c.id !== id));

    if (target && (target.isCloudSynced || target.cloudFileId)) {
      const res = await deleteCloudCard(target);
      if (res.ok) {
        onShowBanner(`☁️ 已從雲端硬碟索引移除「${target.title}」`);
      } else if (res.error) {
        onShowBanner(`⚠️ ${res.error}`);
      }
    }
  };

  // 2. 題庫管理：新增家長自訂題目
  const handleAddCustomQuestion = () => {
    if (!qText.trim() || !qOpt1.trim() || !qOpt2.trim() || !qOpt3.trim() || !qOpt4.trim()) {
      onShowBanner('💡 請填寫完整題幹與 4 個選項（第 1 個選項為正確答案）喔！');
      return;
    }
    const newQ: Grade2Question = {
      id: `custom_${qSubject}_${Date.now()}`,
      subject: qSubject,
      topic: qTopic.trim() || '家長自訂特訓',
      question: qText.trim(),
      options: [qOpt1.trim(), qOpt2.trim(), qOpt3.trim(), qOpt4.trim()],
      answer: qOpt1.trim(),
      explanation: qExplanation.trim() || `正確答案是「${qOpt1.trim()}」，雨晨記起來囉！✨`,
      isCustom: true,
    };
    onUpdateCustomQuestions([newQ, ...customQuestions]);
    setQText('');
    setQOpt1('');
    setQOpt2('');
    setQOpt3('');
    setQOpt4('');
    setQExplanation('');
    onRefreshProgress();
    onShowBanner('📚 已成功新增自訂題目至雨晨的 108 課綱題庫！');
  };

  const handleDeleteCustomQuestion = (id: string) => {
    onUpdateCustomQuestions(customQuestions.filter(q => q.id !== id));
    onRefreshProgress();
  };

  const handleResetAnsweredHistory = () => {
    localStorage.removeItem(ANSWERED_IDS_KEY);
    onRefreshProgress();
    onShowBanner('🔄 已重置所有已答題目紀錄，開啟全新一輪修煉！');
  };

  // 3. 願望卡核銷佇列與家長自訂願望（願望卡只能精靈島混抽抽到，
  // 自訂願望不進抽獎池、由家長手動發放；不再有能量點數門檻）
  const wishCounts = countWishByTemplate(wishRecords);
  const requestedWishRecords = wishRecords
    .filter(r => r.status === 'requested')
    .sort((a, b) => a.wonTimestamp - b.wonTimestamp);
  const customWishDefs = rewardCards.filter(
    r => !(r.id in LEGACY_REWARD_TEMPLATE_MAP) && !isWishCatalogTemplate(r.id)
  );

  const handleRedeemWishCard = (record: WishCardRecord) => {
    onRedeemWishCard(record.recordId);
    onShowBanner(`✅ 已核銷「${record.name}」，願望實現囉！`);
  };

  const handleGrantWishCard = (def: RewardCardItem) => {
    onGrantWishCard({ templateId: def.id, name: def.title, emoji: def.emoji });
    onShowBanner(`🎁 已發放一張「${def.title}」到雨晨的願望卡券包！`);
  };

  const handleAddRewardCard = () => {
    if (!newRewardTitle.trim()) {
      onShowBanner('💡 請輸入獎勵項目名稱喔！');
      return;
    }
    const item: RewardCardItem = {
      id: `reward_${Date.now()}`,
      title: newRewardTitle.trim(),
      emoji: newRewardEmoji || '🎁',
      costPoints: 0, // 願望卡改制後不再用能量兌換，保留欄位供舊資料相容
      unlockedCount: 0,
      redeemedCount: 0,
      pendingRedeem: false,
    };
    onUpdateRewardCards([item, ...rewardCards]);
    setNewRewardTitle('');
    onShowBanner(`🎁 已新增自訂願望「${item.title}」，按「發放一張」給雨晨！`);
  };

  const handleDeleteRewardCard = (id: string) => {
    onUpdateRewardCards(rewardCards.filter(r => r.id !== id));
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPinValue.trim();
    if (cleaned.length < 4) {
      onShowBanner('💡 新密碼請至少輸入 4 個數字或字元喔！');
      return;
    }
    if (cleaned !== confirmPinValue.trim()) {
      onShowBanner('⚠️ 兩次輸入的新密碼不一致，請再確認一次！');
      return;
    }
    const saved = setParentPin(cleaned);
    setCurrentPinPreview(saved);
    setNewPinValue('');
    setConfirmPinValue('');
    setIsEditingPin(false);
    onShowBanner('🔐 家長密碼已更新並儲存！下次進入後台請使用新密碼');
  };

  const allQuestions = [...customQuestions, ...GRADE2_QUESTIONS];
  const filteredQuestions = allQuestions.filter(q =>
    filterSubject === 'all' ? true : q.subject === filterSubject
  );

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col space-y-4">
      {/* 返回教室頂部操作列 + 語音引擎切換 + 修改家長密碼入口 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onExitParentMode}
          className="toy-btn-primary text-white px-4 py-2.5 rounded-2xl font-black text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={17} />
          <span>返回教室</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = setAiTtsEnabled(!aiTtsOn);
              setAiTtsOn(next);
              onShowBanner(
                next
                  ? '🔊 已開啟 AI 進階語音（附文字快取與超額自動降級免費語音保護）'
                  : '🔇 已切回「瀏覽器內建免費語音（zh-TW）」，完全不消耗 AI 配額！'
              );
            }}
            className={`toy-card-3d px-3.5 py-2 rounded-2xl font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer ${
              aiTtsOn ? 'text-purple-700' : 'text-emerald-700'
            }`}
            title="預設使用瀏覽器內建繁體中文語音，不消耗 AI 配額"
          >
            <Volume2 size={16} />
            <span>{aiTtsOn ? 'AI 語音：已開啟' : '語音：免費內建（省額度）'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditingPin(prev => !prev)}
            className="toy-card-3d px-4 py-2 rounded-2xl font-black text-xs sm:text-sm text-teal-800 flex items-center gap-1.5 cursor-pointer"
          >
            <KeyRound size={16} className="text-teal-600" />
            <span>{isEditingPin ? '收合密碼設定' : '修改家長密碼'}</span>
          </button>
        </div>
      </div>

      {/* 修改家長密碼設定區塊 */}
      {isEditingPin && (
        <form
          onSubmit={handleSaveNewPin}
          className="toy-card-3d rounded-[1.75rem] p-4 bg-teal-50/80 border-2 border-teal-200 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm sm:text-base text-teal-900 flex items-center gap-1.5">
              <KeyRound size={17} className="text-teal-600" />
              <span>修改家長後台密碼（存於本機瀏覽器）</span>
            </h3>
            <span className="text-xs font-bold text-teal-700 bg-white px-2.5 py-0.5 rounded-full border border-teal-200">
              目前密碼長度：{currentPinPreview.length} 碼
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="password"
              inputMode="numeric"
              maxLength={12}
              value={newPinValue}
              onChange={e => setNewPinValue(e.target.value)}
              placeholder="輸入新密碼（至少 4 碼）"
              className="px-3.5 py-2 rounded-xl border-2 border-teal-200 bg-white font-bold text-sm"
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={12}
              value={confirmPinValue}
              onChange={e => setConfirmPinValue(e.target.value)}
              placeholder="再次確認新密碼"
              className="px-3.5 py-2 rounded-xl border-2 border-teal-200 bg-white font-bold text-sm"
            />
            <button
              type="submit"
              className="toy-btn-amber text-white px-4 py-2 rounded-xl font-black text-sm cursor-pointer"
            >
              儲存新密碼
            </button>
          </div>
          <p className="text-xs font-bold text-slate-500">
            提示：家長後台可由頂部「雨晨魔法教室」標題／魔法貓咪連點 5 下（或長按 2 秒），或畫面左上角連點 5 下開啟。
          </p>
        </form>
      )}

      {/* 頂部家長後台管理面板與魔法能量調整器 + 雲端卡池手動同步 */}
      <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="toy-icon-base w-14 h-14 flex items-center justify-center bg-gradient-to-b from-emerald-400 to-teal-600 shrink-0"
              style={{ '--toy-shadow': '#0f766e' } as React.CSSProperties}
            >
              <ShieldCheck className="text-white" size={28} />
            </div>
            <div>
              <h2 className="toy-title-3d text-2xl sm:text-3xl font-black leading-tight">
                家長魔法管理後台
              </h2>
              <p className="text-xs sm:text-sm font-bold text-slate-600">
                雲端硬碟照片圖床同步、卡片審核、小二題庫管理與獎勵勾選
              </p>
            </div>
          </div>

          <div className="toy-badge-3d px-4 py-2 rounded-2xl flex items-center gap-2.5">
            <Gem className="text-pink-500" fill="currentColor" size={20} />
            <span className="text-sm font-black text-slate-700">
              能量：<strong className="text-pink-600 text-lg tabular-nums">{magicEnergy}</strong> 點
            </span>
            <button
              type="button"
              onClick={() => {
                onUpdateEnergy(magicEnergy + 100);
                onShowBanner('✨ 家長已為雨晨加發 +100 點魔法能量！');
              }}
              className="bg-pink-500 hover:bg-pink-600 text-white text-xs font-black px-2.5 py-1 rounded-xl cursor-pointer shadow-xs"
            >
              +100 點
            </button>
          </div>
        </div>

        {/* 雲端同步狀態與手動刷新按鈕 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-500">
            ☁️ Google Drive 雲端卡池：
            {lastCloudSyncTime ? `最後同步（台北時間）${lastCloudSyncTime}` : '尚未從雲端同步'}
          </span>
          <button
            type="button"
            onClick={onSyncCloudPool}
            disabled={isSyncingCloud || isUploadingCloud}
            className="px-3.5 py-1.5 rounded-full bg-teal-100 hover:bg-teal-200 text-teal-800 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <RefreshCw size={13} className={isSyncingCloud ? 'animate-spin' : ''} />
            <span>{isSyncingCloud ? '正在同步最新卡池...' : '🔄 同步最新卡池'}</span>
          </button>
        </div>
      </div>

      {/* ⏳ 家長後台最上方醒目顯示：待審核卡片清單（畫布 / 鑑定師送審的作品） */}
      <div
        className={`toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3 border-3 ${
          pendingReviewCards.length > 0
            ? 'bg-gradient-to-br from-amber-50 via-rose-50/70 to-purple-50/70 border-amber-300'
            : 'bg-white/95 border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-black text-lg sm:text-xl text-amber-900 flex items-center gap-2">
              <span>⏳ 待審核卡片清單</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                  pendingReviewCards.length > 0
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {pendingReviewCards.length} 張待審
              </span>
            </h3>
            <p className="text-xs font-bold text-slate-600 mt-0.5">
              雨晨在「畫布」或「鑑定師」送審的作品會先出現在這裡，點擊「通過審核」就會同步雲端並正式加入抽獎池！
            </p>
          </div>
        </div>

        {pendingReviewCards.length === 0 ? (
          <div className="rounded-2xl bg-slate-50/90 border-2 border-dashed border-slate-200 px-4 py-3 text-xs sm:text-sm font-bold text-slate-500 text-center">
            ✨ 目前沒有等待審核的新作品，雨晨在畫布或鑑定師送審後會立刻顯示在這裡喔！
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pendingReviewCards.map(card => (
              <div
                key={card.id}
                className="rounded-2xl p-3.5 bg-white border-2 border-amber-300 shadow-sm flex items-center gap-3 justify-between"
              >
                <div className="w-16 h-16 rounded-2xl bg-purple-50 border-2 border-amber-200 flex items-center justify-center overflow-hidden shrink-0 text-2xl">
                  {card.imageUrl ? (
                    <img
                      src={card.imageUrl}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-white"
                    />
                  ) : (
                    card.emoji
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      待審核
                    </span>
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                      {card.rarity}
                    </span>
                    {card.isCloudSynced ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-700">
                        <Cloud size={10} /> 雲端
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        <Smartphone size={10} /> 本機
                      </span>
                    )}
                  </div>
                  <p className="font-black text-sm text-slate-800 truncate mt-0.5">{card.title}</p>
                  <p className="text-xs font-bold text-slate-500 truncate">{card.description}</p>
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleApproveCard(card.id)}
                    className="px-3 py-1.5 rounded-xl font-black text-xs bg-emerald-500 hover:bg-emerald-600 text-white flex items-center gap-1 cursor-pointer shadow-xs transition-colors"
                  >
                    <CheckCircle2 size={14} /> 通過審核
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(card.id)}
                    className="px-3 py-1 rounded-xl font-bold text-[11px] bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    title="退回並刪除此待審卡片"
                  >
                    <Trash2 size={12} /> 刪除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 三大後台子頁籤：卡片庫 & 審核 / 題庫管理 / 獎勵勾選 */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setSection('cards')}
          className={`${
            section === 'cards' ? 'toy-card-3d-active text-amber-900' : 'toy-card-3d text-slate-700'
          } py-3 px-3 rounded-2xl font-black text-xs sm:text-base flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <ImagePlus size={18} className="text-purple-600 shrink-0" />
          <span>已審核卡片 ({approvedCards.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('questions')}
          className={`${
            section === 'questions' ? 'toy-card-3d-active text-amber-900' : 'toy-card-3d text-slate-700'
          } py-3 px-3 rounded-2xl font-black text-xs sm:text-base flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <BookOpen size={18} className="text-sky-600 shrink-0" />
          <span>題庫管理 ({allQuestions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('rewards')}
          className={`${
            section === 'rewards' ? 'toy-card-3d-active text-amber-900' : 'toy-card-3d text-slate-700'
          } py-3 px-3 rounded-2xl font-black text-xs sm:text-base flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <CheckSquare size={18} className="text-emerald-600 shrink-0" />
          <span>獎勵勾選 ({requestedWishRecords.length} 待實現)</span>
        </button>
      </div>

      {/* 後台分頁 1：卡片庫 & 審核 + WebP 壓縮批次上傳 + 一鍵同步本地卡片到雲端 */}
      {section === 'cards' && (
        <div className="space-y-4">
          {/* 批次新增照片與一鍵同步本地卡片至雲端硬碟 */}
          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-black text-lg text-purple-800">
                  📸 批次上傳照片至 Google Drive 雲端卡池（自動壓縮 WebP ≤ 80KB）
                </h3>
                <p className="text-xs font-bold text-slate-500 mt-0.5">
                  圖片會自動等比例縮放至 600px 內並轉檔 WebP 逐張上傳，雨晨手機開啟網頁即可跨裝置抽卡！
                </p>
              </div>
              <input
                ref={batchInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleBatchUploadPhotos}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => batchInputRef.current?.click()}
                disabled={isUploadingCloud}
                className="toy-btn-primary text-white px-5 py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isUploadingCloud ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                <span>批次選擇照片壓縮上傳</span>
              </button>
            </div>

            {/* 序列上傳進度提示列 */}
            {uploadProgressText && (
              <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 px-4 py-3 flex items-center gap-2.5 text-purple-800 font-black text-xs sm:text-sm">
                <Loader2 size={18} className="animate-spin shrink-0 text-purple-600" />
                <span>{uploadProgressText}</span>
              </div>
            )}

            {/* 一鍵同步本機尚未推上雲端的已審核照片卡片（例如剛上傳的星葉喵1～8） */}
            <div className="rounded-2xl bg-sky-50/90 border-2 border-sky-200 p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-black text-sm text-sky-900 flex items-center gap-1.5">
                  <CloudUpload size={17} className="text-sky-600 shrink-0" />
                  <span>本機待同步至雲端硬碟的照片卡片：{unsyncedLocalCards.length} 張</span>
                </p>
                <p className="text-xs font-bold text-sky-700">
                  若本機已有先前上傳的照片卡（例如星葉喵 1～8），點擊右側按鈕即可一鍵壓縮為 WebP 並推送上雲端！
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncLocalCardsToCloud}
                disabled={isUploadingCloud || unsyncedLocalCards.length === 0}
                className="toy-btn-amber text-white px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <CloudUpload size={16} />
                <span>
                  ☁️ 一鍵同步本地卡片到雲端硬碟
                  {unsyncedLocalCards.length > 0 ? ` (${unsyncedLocalCards.length})` : ''}
                </span>
              </button>
            </div>

            {/* 手動單張新增（支援可選照片壓縮上傳） */}
            <div className="space-y-2.5">
              <span className="text-xs font-black text-slate-600 block">
                或單張建立／上傳一張新的庫洛米或驚喜抽獎卡：
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={newCardTitle}
                  onChange={e => setNewCardTitle(e.target.value)}
                  placeholder="卡片名稱（如：星葉喵限定卡）"
                  className="sm:col-span-2 px-3.5 py-2 rounded-xl border-2 border-purple-200 font-bold text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCardEmoji}
                    onChange={e => setNewCardEmoji(e.target.value)}
                    placeholder="圖示"
                    className="w-14 px-2 py-2 rounded-xl border-2 border-purple-200 font-bold text-center text-base"
                  />
                  <select
                    value={newCardRarity}
                    onChange={e => setNewCardRarity(e.target.value as any)}
                    className="flex-1 px-2.5 py-2 rounded-xl border-2 border-purple-200 font-black text-xs text-purple-700 bg-purple-50"
                  >
                    <option value="SSR">SSR 傳說</option>
                    <option value="SR">SR 璀璨</option>
                    <option value="R">R 精緻</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    ref={singlePhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={e => setSinglePhotoFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => singlePhotoInputRef.current?.click()}
                    disabled={isUploadingCloud}
                    className={`px-3 py-2 rounded-xl font-black text-xs border-2 cursor-pointer shrink-0 ${
                      singlePhotoFile
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-400'
                        : 'bg-purple-50 text-purple-700 border-purple-200 hover:border-purple-400'
                    }`}
                    title="選擇單張照片壓縮上傳至雲端"
                  >
                    {singlePhotoFile ? '📷 已選圖' : '📷 選圖'}
                  </button>
                  <button
                    type="button"
                    onClick={handleAddSingleCard}
                    disabled={isUploadingCloud}
                    className="flex-1 toy-btn-amber text-white px-3 py-2 rounded-xl font-black text-sm flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus size={16} /> 新增
                  </button>
                </div>
              </div>
              {singlePhotoFile && (
                <p className="text-xs font-bold text-emerald-700">
                  已選擇單張圖片：{singlePhotoFile.name}（按「新增」將自動壓縮 WebP 並同步至 Google Drive）
                </p>
              )}
            </div>
          </div>

          {/* 已審核抽獎卡片清單（與上方待審核專區清楚區隔） */}
          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-black text-base sm:text-lg text-slate-800">
                ✅ 已審核抽獎卡片清單（共 {approvedCards.length} 張，可隨時移回待審核或刪除同步雲端）
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {approvedCards.map(card => (
                <div
                  key={card.id}
                  className="rounded-2xl p-3.5 border-2 flex items-center gap-3 justify-between bg-white border-emerald-200"
                >
                  <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center overflow-hidden shrink-0 text-2xl">
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      card.emoji
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                        {card.rarity}
                      </span>
                      {card.isCloudSynced ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-sky-100 text-sky-700">
                          <Cloud size={10} /> 雲端
                        </span>
                      ) : card.imageUrl ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          <Smartphone size={10} /> 待同步
                        </span>
                      ) : null}
                      <span className="font-black text-sm text-slate-800 truncate">{card.title}</span>
                    </div>
                    <p className="text-xs font-bold text-slate-500 truncate mt-0.5">
                      {card.unlocked ? `雨晨已抽中 (${card.unlockedCount}次)` : '雨晨尚未抽中'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleApproveCard(card.id)}
                      className="px-3 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white"
                      title="點擊可暫時停用並移回待審核清單"
                    >
                      <CheckCircle2 size={14} /> 已審核
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="刪除卡片並同步雲端"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 後台分頁 2：108 課綱題庫管理 */}
      {section === 'questions' && (
        <div className="space-y-4">
          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-lg text-sky-800">
                ➕ 新增家長自訂題目（自動加入雨晨的抽題池）
              </h3>
              <button
                type="button"
                onClick={handleResetAnsweredHistory}
                className="px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} /> 重置雨晨已答題紀錄
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={qSubject}
                onChange={e => setQSubject(e.target.value as any)}
                className="px-3.5 py-2 rounded-xl border-2 border-sky-200 font-black text-sm text-sky-800 bg-sky-50"
              >
                <option value="chinese">國語文</option>
                <option value="math">數學</option>
                <option value="life">生活探索</option>
                <option value="english">英文體驗</option>
                <option value="logic">邏輯思考</option>
                <option value="minnan">閩南話</option>
              </select>
              <input
                type="text"
                value={qTopic}
                onChange={e => setQTopic(e.target.value)}
                placeholder="單元小標籤（如：九九乘法）"
                className="sm:col-span-2 px-3.5 py-2 rounded-xl border-2 border-sky-200 font-bold text-sm"
              />
            </div>

            <input
              type="text"
              value={qText}
              onChange={e => setQText(e.target.value)}
              placeholder="輸入題目內容（例如：一盒鉛筆有 8 枝，5 盒共有幾枝？）"
              className="w-full px-3.5 py-2 rounded-xl border-2 border-sky-200 font-bold text-sm"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={qOpt1}
                onChange={e => setQOpt1(e.target.value)}
                placeholder="正確答案選項 ★"
                className="px-3 py-2 rounded-xl border-2 border-emerald-400 bg-emerald-50/50 font-bold text-sm"
              />
              <input
                type="text"
                value={qOpt2}
                onChange={e => setQOpt2(e.target.value)}
                placeholder="誘答選項 2"
                className="px-3 py-2 rounded-xl border-2 border-slate-200 font-bold text-sm"
              />
              <input
                type="text"
                value={qOpt3}
                onChange={e => setQOpt3(e.target.value)}
                placeholder="誘答選項 3"
                className="px-3 py-2 rounded-xl border-2 border-slate-200 font-bold text-sm"
              />
              <input
                type="text"
                value={qOpt4}
                onChange={e => setQOpt4(e.target.value)}
                placeholder="誘答選項 4"
                className="px-3 py-2 rounded-xl border-2 border-slate-200 font-bold text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={qExplanation}
                onChange={e => setQExplanation(e.target.value)}
                placeholder="給雨晨的溫柔解析（選填）"
                className="flex-1 px-3.5 py-2 rounded-xl border-2 border-sky-200 font-bold text-sm"
              />
              <button
                type="button"
                onClick={handleAddCustomQuestion}
                className="toy-btn-primary text-white px-6 py-2.5 rounded-xl font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus size={18} /> 加入題庫
              </button>
            </div>
          </div>

          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `全部 (${allQuestions.length})` },
                  { id: 'chinese', label: '國語文' },
                  { id: 'math', label: '數學' },
                  { id: 'life', label: '生活探索' },
                  { id: 'english', label: '英文體驗' },
                  { id: 'logic', label: '邏輯思考' },
                  { id: 'minnan', label: '閩南話' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilterSubject(tab.id as any)}
                    className={`px-3 py-1 rounded-full font-black text-xs cursor-pointer ${
                      filterSubject === tab.id
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold text-slate-400">
                顯示前 30 題預覽
              </span>
            </div>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredQuestions.slice(0, 30).map(q => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-2xl bg-white border-2 border-slate-100 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-sky-100 text-sky-700">
                        {SUBJECT_NAMES[q.subject]} · {q.topic}
                      </span>
                      {q.isCustom && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-800">
                          家長自訂
                        </span>
                      )}
                    </div>
                    <p className="font-black text-sm text-slate-800">{q.question}</p>
                    <p className="text-xs font-bold text-emerald-700">
                      正確答案：{q.answer}
                    </p>
                  </div>

                  {q.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomQuestion(q.id)}
                      className="text-rose-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                      title="刪除此自訂題"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 後台分頁 3：願望卡核銷佇列與家長自訂願望 */}
      {section === 'rewards' && (
        <div className="space-y-4">
          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <h3 className="font-black text-base sm:text-lg text-slate-800">
              ✅ 待實現願望卡（雨晨已使用、等爸媽打勾核銷，可多張排隊）
            </h3>
            {requestedWishRecords.length === 0 ? (
              <p className="text-sm font-bold text-slate-500">
                目前沒有待實現的願望卡。願望卡在精靈島混抽抽到，雨晨在首飾盒按「使用這張」後會出現在這裡。
              </p>
            ) : (
              <div className="space-y-2.5">
                {requestedWishRecords.map(record => (
                  <div
                    key={record.recordId}
                    className="rounded-2xl p-4 border-2 flex items-center justify-between gap-3 bg-amber-50/90 border-amber-300"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-amber-200 flex items-center justify-center text-2xl shrink-0">
                        {record.emoji}
                      </div>
                      <h4 className="font-black text-sm sm:text-base text-slate-800 break-words">
                        {record.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRedeemWishCard(record)}
                      className="px-4 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-all bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm shrink-0"
                    >
                      <CheckSquare size={16} />
                      <span>打勾核銷一張</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <h3 className="font-black text-lg text-emerald-800">
              🎁 新增家長自訂願望（不進抽獎池、由家長手動發放）
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={newRewardTitle}
                onChange={e => setNewRewardTitle(e.target.value)}
                placeholder="獎勵內容（例如：去吃迴轉壽司）"
                className="sm:col-span-2 px-3.5 py-2 rounded-xl border-2 border-emerald-200 font-bold text-sm"
              />
              <input
                type="text"
                value={newRewardEmoji}
                onChange={e => setNewRewardEmoji(e.target.value)}
                className="w-14 px-2 py-2 rounded-xl border-2 border-emerald-200 text-center text-base"
              />
              <button
                type="button"
                onClick={handleAddRewardCard}
                className="toy-btn-amber text-white px-4 py-2 rounded-xl font-black text-sm flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus size={16} /> 新增自訂願望
              </button>
            </div>
          </div>

          <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 space-y-3">
            <h3 className="font-black text-base sm:text-lg text-slate-800">
              🎟️ 願望卡券包總覽（持有 / 待實現 / 已實現）
            </h3>
            <div className="space-y-2.5">
              {WISH_CARD_CATALOG.map(item => {
                const counts = wishCounts[item.templateId] || {
                  pending: 0,
                  requested: 0,
                  redeemed: 0,
                };
                const redeemedTotal =
                  counts.redeemed + (wishHistoryRedeemed[item.templateId] || 0);
                return (
                  <div
                    key={item.templateId}
                    className="rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 bg-white border-slate-200"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white border border-amber-200 flex items-center justify-center text-2xl shrink-0">
                        {item.emoji}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-sm sm:text-base text-slate-800 break-words">
                          {item.name}
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          {item.tierLabel}・精靈島混抽
                        </span>
                      </div>
                    </div>
                    <span className="text-xs sm:text-sm font-black text-slate-700 shrink-0">
                      持有 {counts.pending}・待實現 {counts.requested}・已實現{' '}
                      {redeemedTotal}
                    </span>
                  </div>
                );
              })}
              {customWishDefs.map(def => {
                const counts = wishCounts[def.id] || {
                  pending: 0,
                  requested: 0,
                  redeemed: 0,
                };
                const redeemedTotal =
                  counts.redeemed + (wishHistoryRedeemed[def.id] || 0);
                return (
                  <div
                    key={def.id}
                    className="rounded-2xl p-3.5 border-2 flex items-center justify-between gap-3 bg-emerald-50/60 border-emerald-200"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-white border border-amber-200 flex items-center justify-center text-2xl shrink-0">
                        {def.emoji}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-sm sm:text-base text-slate-800 break-words">
                          {def.title}
                        </h4>
                        <span className="text-xs font-bold text-slate-500">
                          家長自訂・手動發放
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs sm:text-sm font-black text-slate-700">
                        持有 {counts.pending}・待實現 {counts.requested}・已實現{' '}
                        {redeemedTotal}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleGrantWishCard(def)}
                        className="px-3.5 py-2 rounded-xl font-black text-xs sm:text-sm bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm cursor-pointer"
                      >
                        發放一張
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRewardCard(def.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                        aria-label={`刪除自訂願望 ${def.title}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ParentAdminTab;
