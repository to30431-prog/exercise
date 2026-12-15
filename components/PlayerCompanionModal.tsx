import React from 'react';
import { CompanionPet, PlayerProfile } from '../types';
import { Sparkles, Star, Coins, Shirt, Wand2, Heart, Check } from 'lucide-react';

interface PlayerCompanionModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerProfile: PlayerProfile;
  companionPet: CompanionPet;
  coins: number;
  onUpdateProfile: (profile: PlayerProfile) => void;
  onUpdatePet: (pet: CompanionPet) => void;
  onSpendCoins: (cost: number, itemLabel: string) => boolean;
}

const HAIR_STYLES: { id: PlayerProfile['hairStyle']; label: string; emoji: string }[] = [
  { id: 'twin_tails', label: '俏皮雙馬尾', emoji: '👧' },
  { id: 'long_wavy', label: '浪漫星光長捲髮', emoji: '🧚‍♀️' },
  { id: 'bob_cut', label: '甜美學生短髮', emoji: '👩' },
  { id: 'princess_braid', label: '皇家公主編髮', emoji: '👸' },
];

const HAIR_COLORS: { id: PlayerProfile['hairColor']; label: string; hex: string }[] = [
  { id: 'purple_dream', label: '庫洛米星夜紫', hex: '#7C3AED' },
  { id: 'berry_pink', label: '草莓甜心粉', hex: '#EC4899' },
  { id: 'chestnut_brown', label: '焦糖栗子棕', hex: '#92400E' },
  { id: 'starlight_gold', label: '晨曦星光金', hex: '#EAB308' },
];

const OUTFITS: { id: PlayerProfile['outfit']; label: string; emoji: string }[] = [
  { id: 'magic_robes', label: '皇家魔法學院袍', emoji: '🧙‍♀️' },
  { id: 'kuromi_punk', label: '庫洛米甜酷斗篷', emoji: '😈' },
  { id: 'princess_dress', label: '星鑽公主蓬蓬裙', emoji: '👗' },
  { id: 'island_explorer', label: '精靈島探險家服', emoji: '🧭' },
];

const ACCESSORIES: { id: PlayerProfile['accessory']; label: string; emoji: string }[] = [
  { id: 'witch_hat', label: '星辰巫師帽', emoji: '🎩' },
  { id: 'kuromi_hood', label: '粉紅骷髏蝴蝶頭巾', emoji: '🎀' },
  { id: 'crystal_tiara', label: '粉鑽水晶皇冠', emoji: '👑' },
  { id: 'star_wand', label: '月光寶石法杖', emoji: '🪄' },
];

const PET_SPECIES: { id: CompanionPet['species']; name: string; emoji: string; desc: string }[] = [
  { id: 'luna_cat', name: '露娜喵喵', emoji: '🐱', desc: '擅長解讀魔法課本的星光小貓' },
  { id: 'baku_unicorn', name: '巴庫小飛馬', emoji: '🦄', desc: '能帶雨晨飛往 3D 記帳精靈島的夢幻夥伴' },
  { id: 'star_bunny', name: '星光垂耳兔', emoji: '🐰', desc: '耳朵會一閃一閃發亮、最愛吃草莓的精靈兔' },
  { id: 'crystal_fox', name: '琉璃九尾小狐', emoji: '🦊', desc: '守護精靈島寶庫與星星幣的聰明小狐狸' },
];

const ISLAND_DECOR_SHOP: { id: string; title: string; emoji: string; cost: number; desc: string }[] = [
  { id: 'island_fountain_01', title: '星光許願噴泉', emoji: '⛲', cost: 60, desc: '擺在 3D 精靈島廣場中央的七彩噴泉' },
  { id: 'kuromi_arch_01', title: '庫洛米紫晶拱門', emoji: '⛩️', cost: 80, desc: '魔法學校門口的甜酷蝴蝶結拱門' },
  { id: 'strawberry_gazebo', title: '草莓下午茶涼亭', emoji: '🍓', cost: 100, desc: '隨行精靈最喜歡休息的甜點涼亭' },
  { id: 'rainbow_bridge', title: '彩虹琉璃小橋', emoji: '🌈', cost: 120, desc: '連接魔法教室與記帳精靈島的空中小橋' },
];

const PlayerCompanionModal: React.FC<PlayerCompanionModalProps> = ({
  isOpen,
  onClose,
  playerProfile,
  companionPet,
  coins,
  onUpdateProfile,
  onUpdatePet,
  onSpendCoins,
}) => {
  if (!isOpen) return null;

  const currentOutfit = OUTFITS.find(o => o.id === playerProfile.outfit) || OUTFITS[0];
  const currentAcc = ACCESSORIES.find(a => a.id === playerProfile.accessory) || ACCESSORIES[0];
  const currentHairColor = HAIR_COLORS.find(c => c.id === playerProfile.hairColor) || HAIR_COLORS[0];
  const currentPetInfo = PET_SPECIES.find(p => p.id === companionPet.species) || PET_SPECIES[0];

  const handleBuyDecoration = (decorId: string, title: string, cost: number) => {
    if (playerProfile.unlockedDecorations.includes(decorId)) return;
    const ok = onSpendCoins(cost, title);
    if (ok) {
      onUpdateProfile({
        ...playerProfile,
        unlockedDecorations: [...playerProfile.unlockedDecorations, decorId],
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 p-4 sm:p-6 flex flex-col overflow-y-auto">
      <div className="toy-card-3d rounded-[2.5rem] p-5 sm:p-6 max-w-4xl w-full mx-auto my-auto space-y-5">
        {/* 頂部列 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="toy-icon-base w-12 h-12 flex items-center justify-center bg-gradient-to-b from-pink-400 to-purple-600"
              style={{ '--toy-shadow': '#7e22ce' } as React.CSSProperties}
            >
              <Shirt className="text-white" size={24} />
            </div>
            <div>
              <h3 className="toy-title-3d text-xl sm:text-2xl font-black">
                我的角色換裝 ＆ 隨行精靈（3D 精靈島通行證）
              </h3>
              <p className="text-xs font-bold text-slate-500">
                設定雨晨的代表外觀、隨行精靈與預先解鎖「3D 記帳精靈島」裝飾
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="toy-badge-3d px-4 py-1.5 rounded-full flex items-center gap-1.5">
              <Coins size={18} className="text-amber-500" />
              <span className="text-sm font-black text-amber-700 tabular-nums">
                學院獎金：{coins} 星星幣
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-black text-2xl flex items-center justify-center cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        {/* 角色與隨行精靈 3D 展示舞台 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 左側：雨晨代表角色卡與換裝設定 */}
          <div className="rounded-3xl bg-gradient-to-b from-purple-50/90 to-pink-50/80 border-3 border-purple-200 p-4 space-y-3.5">
            <div className="flex items-center gap-3.5 bg-white rounded-2xl p-3.5 border-2 border-pink-100 shadow-xs">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border-3 border-white shadow-md shrink-0 relative"
                style={{ backgroundColor: currentHairColor.hex }}
              >
                <span>{currentOutfit.emoji}</span>
                <span className="absolute -top-2 -right-2 text-xl drop-shadow">{currentAcc.emoji}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-lg text-purple-900">{playerProfile.name}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-pink-100 text-pink-700">
                    {playerProfile.title}
                  </span>
                </div>
                <p className="text-xs font-bold text-slate-600 mt-1">
                  造型：{ currentOutfit.label } · { currentAcc.label }
                </p>
              </div>
            </div>

            {/* 髮型與髮色 */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-purple-800 block">✨ 選擇髮型與魔法髮色：</label>
              <div className="grid grid-cols-2 gap-2">
                {HAIR_STYLES.map(h => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onUpdateProfile({ ...playerProfile, hairStyle: h.id })}
                    className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border-2 transition-all ${
                      playerProfile.hairStyle === h.id
                        ? 'bg-purple-600 text-white border-purple-700 shadow-xs'
                        : 'bg-white text-slate-700 border-purple-100 hover:border-purple-300'
                    }`}
                  >
                    <span>{h.emoji}</span>
                    <span>{h.label}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {HAIR_COLORS.map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onUpdateProfile({ ...playerProfile, hairColor: c.id })}
                    className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black text-white border-2 cursor-pointer transition-transform ${
                      playerProfile.hairColor === c.id ? 'scale-105 border-amber-300 ring-2 ring-amber-400' : 'border-white opacity-85'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 服裝與配件 */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-purple-800 block">👗 選擇學院服裝與頭飾配件：</label>
              <div className="grid grid-cols-2 gap-2">
                {OUTFITS.map(o => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => onUpdateProfile({ ...playerProfile, outfit: o.id })}
                    className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border-2 transition-all ${
                      playerProfile.outfit === o.id
                        ? 'bg-pink-500 text-white border-pink-600 shadow-xs'
                        : 'bg-white text-slate-700 border-pink-100 hover:border-pink-300'
                    }`}
                  >
                    <span>{o.emoji}</span>
                    <span>{o.label}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {ACCESSORIES.map(a => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onUpdateProfile({ ...playerProfile, accessory: a.id })}
                    className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border-2 transition-all ${
                      playerProfile.accessory === a.id
                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                        : 'bg-white text-slate-700 border-amber-100 hover:border-amber-300'
                    }`}
                  >
                    <span>{a.emoji}</span>
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 右側：隨行精靈養成與精靈島裝飾商店預覽 */}
          <div className="rounded-3xl bg-gradient-to-b from-sky-50/90 to-amber-50/80 border-3 border-sky-200 p-4 flex flex-col justify-between space-y-3.5">
            <div className="space-y-3">
              {/* 隨行精靈狀態卡 */}
              <div className="bg-white rounded-2xl p-3.5 border-2 border-sky-100 shadow-xs flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-b from-amber-100 to-pink-100 border-2 border-amber-300 flex items-center justify-center text-4xl shrink-0 animate-slow-bounce">
                  {currentPetInfo.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-lg text-sky-900">{companionPet.name}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300">
                      Lv.{companionPet.level} · {companionPet.stageTitle}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">{currentPetInfo.desc}</p>
                  {/* 精靈成長經驗條 */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden border border-sky-200">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-pink-500 transition-all"
                        style={{ width: `${Math.min(100, companionPet.exp)}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-black text-sky-700 tabular-nums">
                      EXP {companionPet.exp}/100
                    </span>
                  </div>
                </div>
              </div>

              {/* 切換隨行精靈夥伴 */}
              <div className="space-y-1.5">
                <label className="text-xs font-black text-sky-900 flex items-center gap-1">
                  <Heart size={14} className="text-rose-500" /> 選擇隨行精靈夥伴（答題時會一起獲得經驗值長大）：
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PET_SPECIES.map(pet => (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() =>
                        onUpdatePet({
                          ...companionPet,
                          species: pet.id,
                          name: pet.name,
                        })
                      }
                      className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer border-2 transition-all ${
                        companionPet.species === pet.id
                          ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                          : 'bg-white text-slate-700 border-sky-100 hover:border-sky-300'
                      }`}
                    >
                      <span className="text-lg">{pet.emoji}</span>
                      <span>{pet.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D 記帳精靈島裝飾兌換（使用學院獎金/星星幣） */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-black text-amber-900 flex items-center gap-1">
                  <Sparkles size={14} className="text-amber-500" /> 3D 記帳精靈島裝飾工坊（用學院獎金解鎖）：
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ISLAND_DECOR_SHOP.map(decor => {
                    const isOwned = playerProfile.unlockedDecorations.includes(decor.id);
                    return (
                      <div
                        key={decor.id}
                        className={`p-2.5 rounded-2xl border-2 flex items-center justify-between gap-2 ${
                          isOwned ? 'bg-emerald-50/70 border-emerald-200' : 'bg-white border-amber-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-2xl shrink-0">{decor.emoji}</span>
                          <div className="min-w-0">
                            <p className="font-black text-xs text-slate-800 truncate">{decor.title}</p>
                            <p className="text-[11px] font-bold text-slate-500 truncate">{decor.desc}</p>
                          </div>
                        </div>
                        {isOwned ? (
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 shrink-0">
                            <Check size={12} /> 已擁有
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleBuyDecoration(decor.id, decor.title, decor.cost)}
                            className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black shrink-0 cursor-pointer"
                          >
                            {decor.cost} 幣購買
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full toy-btn-primary text-white py-3 rounded-2xl font-black text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wand2 size={18} />
              <span>儲存角色與隨行精靈設定</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlayerCompanionModal;
