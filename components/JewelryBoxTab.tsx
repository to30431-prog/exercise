import React, { useState, useEffect } from 'react';
import {
  GachaCard,
  GachaHistoryEntry,
  RewardCardItem,
  WishCardRecord,
} from '../types';
import {
  isWishCatalogTemplate,
  LEGACY_REWARD_TEMPLATE_MAP,
  WISH_CARD_CATALOG,
} from '../services/wishCardCatalog';
import { countWishByTemplate } from '../services/wishCardSync';
import {
  Gem,
  Sparkles,
  Crown,
  CheckCircle2,
  Clock,
  Heart,
  Coins,
  History,
  RefreshCw,
  X,
  ZoomIn,
} from 'lucide-react';

interface JewelryBoxTabProps {
  magicEnergy: number;
  coins: number;
  gachaCards: GachaCard[];
  gachaHistory: GachaHistoryEntry[];
  rewardCards: RewardCardItem[]; // 家長自訂願望定義（內建五種已遷移為願望卡）
  wishRecords: WishCardRecord[];
  wishHistoryRedeemed: Record<string, number>;
  wishSynced: boolean; // 是否已收到精靈島 wallet（未握手顯示本機快取）
  onUseWishCard: (templateId: string) => void;
  onOpenCharacterModal: () => void;
  onShowBanner: (msg: string) => void;
  isSyncingCloud: boolean;
  lastCloudSyncTime: string | null;
  onSyncCloudPool: () => void;
}

const JewelryBoxTab: React.FC<JewelryBoxTabProps> = ({
  magicEnergy,
  coins,
  gachaCards,
  gachaHistory,
  rewardCards,
  wishRecords,
  wishHistoryRedeemed,
  wishSynced,
  onUseWishCard,
  onOpenCharacterModal,
  onShowBanner,
  isSyncingCloud,
  lastCloudSyncTime,
  onSyncCloudPool,
}) => {
  const [subTab, setSubTab] = useState<'kuromi' | 'rewards'>('kuromi');
  const [previewCard, setPreviewCard] = useState<GachaCard | null>(null);
  const [filterSeries, setFilterSeries] = useState<'all' | 'kuromi' | 'jewelry' | 'custom'>('all');

  useEffect(() => {
    if (!previewCard) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewCard(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewCard]);

  const getHighResImageUrl = (url: string): string => {
    if (!url) return url;
    if (url.includes('drive.google.com/thumbnail') && url.includes('sz=w')) {
      return url.replace(/sz=w\d+/i, 'sz=w1600');
    }
    return url;
  };

  // 僅保留 approved === true 的卡片供收藏顯示（抽卡在精靈島獎勵櫃台混抽）
  const approvedPool = gachaCards.filter(c => c.approved === true);
  const unlockedCards = gachaCards.filter(c => c.unlocked && c.approved === true);

  // 願望卡券包：只能在精靈島混抽抽到，教室不再用魔法能量兌換。
  const wishCounts = countWishByTemplate(wishRecords);
  const customWishDefs = rewardCards.filter(
    r => !(r.id in LEGACY_REWARD_TEMPLATE_MAP) && !isWishCatalogTemplate(r.id)
  );
  const knownWishTemplateIds = new Set([
    ...WISH_CARD_CATALOG.map(item => item.templateId),
    ...customWishDefs.map(r => r.id),
  ]);
  // 券包裡有、但本機沒有定義的 template（例如家長刪掉自訂定義後）仍要顯示。
  const unknownWishDefs = Array.from(
    new Map(
      wishRecords
        .filter(r => !knownWishTemplateIds.has(r.templateId))
        .map(r => [
          r.templateId,
          { templateId: r.templateId, name: r.name, emoji: r.emoji },
        ])
    ).values()
  );

  const handleUseWishCard = (templateId: string, name: string) => {
    onUseWishCard(templateId);
    onShowBanner(`🎁 已使用「${name}」！請找爸媽在「家長後台」打勾實現願望 ✨`);
  };

  const renderWishCard = (item: {
    templateId: string;
    name: string;
    emoji: string;
    tierLabel?: string;
  }) => {
    const counts = wishCounts[item.templateId] || {
      pending: 0,
      requested: 0,
      redeemed: 0,
    };
    const redeemedTotal =
      counts.redeemed + (wishHistoryRedeemed[item.templateId] || 0);
    const notWonYet =
      counts.pending + counts.requested + redeemedTotal === 0;
    return (
      <div
        key={item.templateId}
        className={`toy-card-3d rounded-[1.75rem] p-4 flex items-center gap-3.5 justify-between ${
          notWonYet ? 'opacity-60 grayscale' : ''
        }`}
      >
        <div className="w-14 h-14 rounded-2xl bg-amber-50 border-2 border-amber-200 flex items-center justify-center text-3xl shrink-0">
          {item.emoji}
        </div>

        <div className="flex-1 min-w-0">
          <h4 className="font-black text-base text-slate-800 leading-snug break-words">
            {item.name}
          </h4>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            {item.tierLabel && (
              <span className="text-xs font-black text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                {item.tierLabel}
              </span>
            )}
            {notWonYet ? (
              <span className="text-xs font-black text-slate-500">
                還沒抽到，去精靈島抽獎吧
              </span>
            ) : (
              <>
                <span className="text-xs font-black text-pink-600 bg-pink-50 px-2.5 py-0.5 rounded-full border border-pink-200">
                  持有 ×{counts.pending}
                </span>
                {counts.requested > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-black text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                    <Clock size={12} /> 待實現 ×{counts.requested}
                  </span>
                )}
                {redeemedTotal > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 size={12} /> 已實現 {redeemedTotal} 次
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {counts.pending > 0 && (
          <button
            type="button"
            onClick={() => handleUseWishCard(item.templateId, item.name)}
            className="toy-btn-amber text-white px-4 py-2.5 rounded-2xl font-black text-xs sm:text-sm shrink-0 cursor-pointer"
          >
            使用這張
          </button>
        )}
      </div>
    );
  };

  const rarityBadge = (rarity: GachaCard['rarity']) => {
    switch (rarity) {
      case 'SSR':
        return 'bg-gradient-to-r from-amber-400 via-rose-500 to-purple-600 text-white border-white';
      case 'SR':
        return 'bg-gradient-to-r from-purple-500 to-pink-500 text-white border-white';
      default:
        return 'bg-sky-500 text-white border-white';
    }
  };

  const filteredApprovedCards = approvedPool.filter(c => {
    if (filterSeries === 'all') return true;
    return c.series === filterSeries;
  });

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col space-y-4">
      {/* 頂部魔法能量看板與學院星星幣 + 雲端卡池同步列 */}
      <div className="toy-card-3d rounded-[2rem] p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="toy-icon-base w-14 h-14 flex items-center justify-center bg-gradient-to-b from-pink-400 to-purple-600 shrink-0"
              style={{ '--toy-shadow': '#7e22ce' } as React.CSSProperties}
            >
              <Crown className="text-yellow-300" size={30} />
            </div>
            <div>
              <h2 className="toy-title-3d text-2xl sm:text-3xl font-black leading-tight">
                雨晨的魔法首飾盒
              </h2>
              <p className="text-xs sm:text-sm font-bold text-slate-600">
                收集庫洛米卡片、閃亮珠寶與願望獎勵卡 ✨
              </p>
              <p className="text-xs sm:text-sm font-black text-pink-600">
                🎁 抽獎去精靈島獎勵櫃台混抽喔！
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <div className="toy-badge-3d px-4 py-2 rounded-full flex items-center gap-2">
              <Gem className="text-pink-500 animate-pulse" fill="currentColor" size={22} />
              <div className="text-left">
                <span className="text-[11px] font-black text-slate-500 block leading-none">魔法能量</span>
                <span className="text-xl font-black text-pink-600 tabular-nums">{magicEnergy} 點</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCharacterModal}
              className="toy-badge-3d px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer hover:scale-105 transition-transform"
              title="點擊前往角色換裝與精靈島裝飾商店"
            >
              <Coins className="text-amber-500" size={22} />
              <div className="text-left">
                <span className="text-[11px] font-black text-slate-500 block leading-none">學院獎金</span>
                <span className="text-xl font-black text-amber-700 tabular-nums">{coins} 幣</span>
              </div>
            </button>
          </div>
        </div>

        {/* 輕量雲端卡池手動刷新與台北最後同步時間 */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-pink-100/80">
          <span className="text-xs font-bold text-slate-500">
            ☁️ 雲端卡片庫：{lastCloudSyncTime ? `最後同步（台北時間）${lastCloudSyncTime}` : '尚未同步雲端卡池'}
          </span>
          <button
            type="button"
            onClick={onSyncCloudPool}
            disabled={isSyncingCloud}
            className="px-3.5 py-1.5 rounded-full bg-purple-100 hover:bg-purple-200 text-purple-800 font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <RefreshCw size={13} className={isSyncingCloud ? 'animate-spin' : ''} />
            <span>{isSyncingCloud ? '同步雲端卡片庫中...' : '🔄 同步最新卡池'}</span>
          </button>
        </div>
      </div>

      {/* 子分頁切換按鈕：庫洛米與珠寶卡片庫 / 願望獎勵卡（抽卡已移到精靈島獎勵櫃台） */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setSubTab('kuromi')}
          className={`${
            subTab === 'kuromi' ? 'toy-card-3d-active text-amber-900' : 'toy-card-3d text-slate-700'
          } py-3 px-3 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <Sparkles size={18} className="text-purple-500 shrink-0" />
          <span>卡片庫 ({unlockedCards.length}/{approvedPool.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('rewards')}
          className={`${
            subTab === 'rewards' ? 'toy-card-3d-active text-amber-900' : 'toy-card-3d text-slate-700'
          } py-3 px-3 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-1.5 cursor-pointer`}
        >
          <Heart size={18} className="text-rose-500 shrink-0" />
          <span>願望獎勵卡</span>
        </button>
      </div>

      {/* 子分頁 1：我的收藏珠寶／庫洛米已審核卡片庫 */}
      {subTab === 'kuromi' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: '全部收藏' },
                { id: 'kuromi', label: '😈 庫洛米系列' },
                { id: 'jewelry', label: '💍 皇家珠寶' },
                { id: 'custom', label: '📸 爸媽驚喜照片卡' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterSeries(tab.id as any)}
                  className={`px-3.5 py-1.5 rounded-full font-black text-xs sm:text-sm cursor-pointer transition-all ${
                    filterSeries === tab.id
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border-2 border-purple-100 hover:border-purple-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs sm:text-sm font-black text-purple-700">
              已收集：{unlockedCards.length} / {approvedPool.length} 張
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {filteredApprovedCards.map(card => {
              const isUnlocked = card.unlocked === true;
              return (
                <div
                  key={card.id}
                  role={isUnlocked ? 'button' : undefined}
                  tabIndex={isUnlocked ? 0 : undefined}
                  onClick={isUnlocked ? () => setPreviewCard(card) : undefined}
                  onKeyDown={
                    isUnlocked
                      ? e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPreviewCard(card);
                          }
                        }
                      : undefined
                  }
                  className={`rounded-[1.75rem] p-4 flex flex-col items-center text-center justify-between gap-2.5 transition-all select-none ${
                    isUnlocked
                      ? 'toy-card-3d bg-white cursor-pointer hover:-translate-y-1.5 hover:shadow-xl active:translate-y-0.5 group'
                      : 'bg-slate-100/80 border-3 border-dashed border-slate-300 opacity-75 cursor-default'
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${rarityBadge(
                        card.rarity
                      )}`}
                    >
                      {card.rarity}
                    </span>
                    {isUnlocked ? (
                      <span className="text-xs font-black text-pink-600 bg-pink-50 px-2 py-0.5 rounded-full border border-pink-200">
                        擁有 ×{card.unlockedCount || 1}
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-400">未解鎖 🔒</span>
                    )}
                  </div>

                  {isUnlocked ? (
                    card.imageUrl ? (
                      <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border-3 border-purple-200 shadow-sm bg-purple-50 group-hover:border-pink-400 transition-colors">
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 text-purple-600 shadow-sm flex items-center justify-center opacity-90 group-hover:scale-110 transition-transform">
                          <ZoomIn size={14} />
                        </span>
                      </div>
                    ) : (
                      <div className="w-20 h-20 rounded-3xl bg-gradient-to-b from-purple-50 to-pink-50 border-2 border-purple-200 flex items-center justify-center text-4xl shadow-inner group-hover:scale-105 transition-transform">
                        {card.emoji}
                      </div>
                    )
                  ) : (
                    <div className="w-20 h-20 rounded-3xl bg-slate-200 flex items-center justify-center text-3xl text-slate-400">
                      ❓
                    </div>
                  )}

                  <div className="space-y-1">
                    <h4 className="font-black text-sm sm:text-base text-slate-800 leading-snug">
                      {isUnlocked ? card.title : '神秘未解鎖卡片'}
                    </h4>
                    <p className="text-xs font-bold text-slate-500 leading-relaxed">
                      {isUnlocked
                        ? card.description
                        : '去精靈島獎勵櫃台混抽就有機會抽中喔！'}
                    </p>
                    {isUnlocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-purple-600 pt-0.5">
                        <ZoomIn size={12} /> 點擊看完整大圖
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {/* 近期抽卡紀錄 */}
          {gachaHistory.length > 0 && (
            <div className="w-full max-w-lg pt-3 border-t border-slate-100 text-left space-y-2">
              <span className="text-xs font-black text-purple-700 flex items-center gap-1.5">
                <History size={14} /> 最近抽卡紀錄：
              </span>
              <div className="flex flex-wrap gap-2">
                {gachaHistory.slice(0, 6).map(item => (
                  <div
                    key={item.id}
                    className="px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-xs font-bold text-purple-900 flex items-center gap-1.5"
                  >
                    <span>{item.emoji}</span>
                    <span>{item.cardTitle}</span>
                    <span className="text-[10px] text-purple-400">({item.drawnAt})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* 子分頁 2：願望卡券包（精靈島混抽抽到、教室使用、家長後台核銷） */}
      {subTab === 'rewards' && (
        <div className="space-y-3.5">
          <div className="toy-card-3d rounded-2xl p-4 bg-gradient-to-r from-rose-50 to-amber-50 space-y-1">
            <p className="text-xs sm:text-sm font-black text-slate-700">
              💖 願望卡是在「精靈島」混抽抽到的實體大獎，用掉就沒了喔！抽到後在這裡按「使用這張」，再請爸媽到「家長後台」打勾實現。
            </p>
            {!wishSynced && (
              <p className="text-xs font-bold text-amber-700">
                📌 目前顯示本機快取的券包；從精靈島開啟可同步最新券包。
              </p>
            )}
          </div>

          {(['最稀有大獎', '大獎', '幸運獎', '小驚喜'] as const).map(tierLabel => (
            <div key={tierLabel} className="space-y-2.5">
              <h3 className="font-black text-sm sm:text-base text-purple-800 px-1">
                {tierLabel}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {WISH_CARD_CATALOG.filter(item => item.tierLabel === tierLabel).map(
                  item => renderWishCard(item)
                )}
              </div>
            </div>
          ))}

          {(customWishDefs.length > 0 || unknownWishDefs.length > 0) && (
            <div className="space-y-2.5">
              <h3 className="font-black text-sm sm:text-base text-purple-800 px-1">
                家長自訂願望
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {customWishDefs.map(def =>
                  renderWishCard({
                    templateId: def.id,
                    name: def.title,
                    emoji: def.emoji,
                  })
                )}
                {unknownWishDefs.map(item => renderWishCard(item))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 已解鎖收藏卡片全螢幕大圖預覽燈箱（Lightbox） */}
      {previewCard && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewCard(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`收藏卡片預覽：${previewCard.title}`}
        >
          <div
            className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto toy-card-3d rounded-[2.25rem] bg-gradient-to-b from-white via-purple-50/40 to-pink-50/50 p-5 sm:p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewCard(null)}
              aria-label="關閉大圖預覽"
              className="absolute top-3.5 right-3.5 z-10 w-10 h-10 rounded-full bg-white/95 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border-2 border-purple-200 shadow-md flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={20} />
            </button>

            {/* 頂部稀有度與持有數量徽章 */}
            <div className="flex flex-wrap items-center justify-center gap-2 pr-8">
              <span
                className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-black border-2 shadow-xs ${rarityBadge(
                  previewCard.rarity
                )}`}
              >
                {previewCard.rarity} 收藏卡
              </span>
              <span className="px-3 py-1 rounded-full text-xs sm:text-sm font-black text-pink-600 bg-pink-50 border-2 border-pink-200">
                擁有 ×{previewCard.unlockedCount || 1}
              </span>
              {previewCard.unlockedAt && (
                <span className="px-3 py-1 rounded-full text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200">
                  獲得於 {previewCard.unlockedAt}
                </span>
              )}
            </div>

            {/* 未裁切完整比例高清卡片大圖 */}
            {previewCard.imageUrl ? (
              <div className="w-full rounded-3xl bg-white/95 border-4 border-white shadow-inner p-2 sm:p-3 flex items-center justify-center">
                <img
                  src={getHighResImageUrl(previewCard.imageUrl)}
                  alt={previewCard.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[58dvh] object-contain rounded-2xl"
                />
              </div>
            ) : (
              <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-[2.5rem] bg-gradient-to-b from-purple-100 via-pink-50 to-amber-50 border-4 border-white shadow-lg flex items-center justify-center text-8xl">
                {previewCard.emoji}
              </div>
            )}

            {/* 卡片名稱與紀念說明文字 */}
            <div className="space-y-1.5 max-w-md px-1">
              <h3 className="text-2xl sm:text-3xl font-black text-purple-900 leading-tight">
                {previewCard.title}
              </h3>
              <p className="text-sm sm:text-base font-bold text-slate-600 leading-relaxed">
                {previewCard.description}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JewelryBoxTab;
