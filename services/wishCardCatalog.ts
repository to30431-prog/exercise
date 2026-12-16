// 願望卡合併清單（教室端）：與精靈島端完全一致的 20 種。
// 願望卡只能在精靈島混抽抽到（實體大獎），教室不再用魔法能量兌換；
// 這裡只定義 templateId / name / emoji / tierLabel 供券包顯示與同步對照。

export type WishCardTier = 'rarest' | 'grand' | 'lucky' | 'surprise';

export interface WishCardCatalogItem {
  templateId: string;
  name: string;
  emoji: string;
  tier: WishCardTier;
  tierLabel: string;
}

export const WISH_CARD_CATALOG: WishCardCatalogItem[] = [
  // rarest 最稀有大獎
  { templateId: 'grand_cash_100', name: '獎金 100 元', emoji: '💰', tier: 'rarest', tierLabel: '最稀有大獎' },
  { templateId: 'grand_park_60', name: '去公園玩 60 分鐘', emoji: '🌳', tier: 'rarest', tierLabel: '最稀有大獎' },
  { templateId: 'grand_sleep_20', name: '晚睡 20 分鐘', emoji: '🌙', tier: 'rarest', tierLabel: '最稀有大獎' },
  { templateId: 'grand_secret_gift', name: '秘密小禮物券', emoji: '🎁', tier: 'rarest', tierLabel: '最稀有大獎' },
  { templateId: 'grand_wish', name: '許願券', emoji: '⭐', tier: 'rarest', tierLabel: '最稀有大獎' },
  // grand 大獎
  { templateId: 'grand_cash_50', name: '獎金 50 元', emoji: '💵', tier: 'grand', tierLabel: '大獎' },
  { templateId: 'grand_icecream', name: '冰淇淋券', emoji: '🍦', tier: 'grand', tierLabel: '大獎' },
  { templateId: 'grand_park_30', name: '去公園玩 30 分鐘', emoji: '🛝', tier: 'grand', tierLabel: '大獎' },
  { templateId: 'grand_play_30', name: '親子桌遊或爸爸陪玩 30 分鐘', emoji: '🎲', tier: 'grand', tierLabel: '大獎' },
  // lucky 幸運獎
  { templateId: 'grand_cash_20', name: '獎金 20 元', emoji: '🪙', tier: 'lucky', tierLabel: '幸運獎' },
  { templateId: 'grand_snack', name: '小點心券（布丁等）', emoji: '🍪', tier: 'lucky', tierLabel: '幸運獎' },
  { templateId: 'grand_sleep_10', name: '晚睡 10 分鐘', emoji: '🌜', tier: 'lucky', tierLabel: '幸運獎' },
  { templateId: 'grand_choose_dish', name: '選一道今晚的菜', emoji: '🍽️', tier: 'lucky', tierLabel: '幸運獎' },
  { templateId: 'grand_draw_20', name: '爸爸陪畫畫 20 分鐘', emoji: '🎨', tier: 'lucky', tierLabel: '幸運獎' },
  { templateId: 'grand_cartoon_30', name: '看一集喜歡的卡通（30分鐘）', emoji: '📺', tier: 'lucky', tierLabel: '幸運獎' },
  // surprise 小驚喜
  { templateId: 'grand_cash_10', name: '獎金 10 元', emoji: '🪙', tier: 'surprise', tierLabel: '小驚喜' },
  { templateId: 'grand_choose_story', name: '睡前故事券', emoji: '📖', tier: 'surprise', tierLabel: '小驚喜' },
  { templateId: 'grand_choose_breakfast', name: '選週末早餐', emoji: '🥞', tier: 'surprise', tierLabel: '小驚喜' },
  { templateId: 'grand_sticker', name: '貼紙或小文具券', emoji: '✏️', tier: 'surprise', tierLabel: '小驚喜' },
  { templateId: 'grand_hug', name: '抱抱券', emoji: '🤗', tier: 'surprise', tierLabel: '小驚喜' },
];

export const WISH_CARD_CATALOG_BY_ID: Record<string, WishCardCatalogItem> =
  Object.fromEntries(WISH_CARD_CATALOG.map(item => [item.templateId, item]));

// 舊版能量兌換獎勵卡 id → 新願望卡 templateId（一次性遷移對照）。
// 不在表內的舊 id 視為家長自訂願望，templateId 沿用其 id。
export const LEGACY_REWARD_TEMPLATE_MAP: Record<string, string> = {
  reward_001: 'grand_cartoon_30',
  reward_002: 'grand_snack',
  reward_003: 'grand_park_30',
  reward_004: 'grand_sticker',
  reward_005: 'grand_choose_story',
};

export function isWishCatalogTemplate(templateId: string): boolean {
  return templateId in WISH_CARD_CATALOG_BY_ID;
}
