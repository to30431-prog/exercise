import { GachaCard } from '../types';

// 精靈島 ↔ 雨晨魔法教室收藏同步（教室端）。
// 共用帳本在精靈島既有 Firebase 存檔；教室不直接寫雲端，
// 只與開啟它的精靈島視窗交換自製卡 ID（origin 嚴格檢查）。
// 系統預設圖示卡不送出、也不接受島上訊息解鎖。

export const ELF_ISLAND_ORIGINS = new Set([
  'https://accounting-lemon-delta.vercel.app',
  'http://localhost:3000',
  'http://localhost:5173',
]);

const MESSAGE_TYPE = 'elf-island-card-sync';
const PENDING_SYNC_KEY = 'elfIslandSyncedCardIds';
const CARD_ID_PATTERN = /^[A-Za-z0-9_-]{3,128}$/;

export const SYSTEM_DEFAULT_CARD_IDS = new Set([
  'kuromi_001',
  'kuromi_002',
  'kuromi_003',
  'kuromi_004',
  'kuromi_005',
  'jewelry_001',
  'jewelry_002',
  'jewelry_003',
  'jewelry_004',
  'magic_001',
]);

export interface CardSyncMessage {
  type: typeof MESSAGE_TYPE;
  version: 1;
  kind: 'ready' | 'collection';
  source: 'island' | 'classroom';
  collectedCardIds: string[];
}

export function cleanSyncedCardIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (id): id is string =>
          typeof id === 'string' &&
          CARD_ID_PATTERN.test(id) &&
          !SYSTEM_DEFAULT_CARD_IDS.has(id)
      )
    )
  ).slice(0, 500);
}

export function isCloudCustomCard(card: GachaCard): boolean {
  return (
    !SYSTEM_DEFAULT_CARD_IDS.has(card.id) &&
    (card.isCloudSynced === true || Boolean(card.cloudFileId))
  );
}

export function collectCustomUnlockedIds(cards: GachaCard[]): string[] {
  return cleanSyncedCardIds(
    cards.filter((c) => isCloudCustomCard(c) && c.unlocked).map((c) => c.id)
  );
}

export function applySyncedCardIds(
  cards: GachaCard[],
  ids: string[]
): GachaCard[] {
  const wanted = new Set(cleanSyncedCardIds(ids));
  if (wanted.size === 0) return cards;
  let changed = false;
  const next = cards.map((card) => {
    if (!wanted.has(card.id) || !isCloudCustomCard(card) || card.unlocked) {
      return card;
    }
    changed = true;
    return {
      ...card,
      unlocked: true,
      unlockedCount: Math.max(1, card.unlockedCount || 0),
      unlockedAt: card.unlockedAt || '精靈島同步',
    };
  });
  return changed ? next : cards;
}

export function loadPendingSyncedIds(): string[] {
  try {
    return cleanSyncedCardIds(
      JSON.parse(localStorage.getItem(PENDING_SYNC_KEY) || '[]')
    );
  } catch {
    return [];
  }
}

export function savePendingSyncedIds(ids: string[]): string[] {
  const merged = cleanSyncedCardIds([...loadPendingSyncedIds(), ...ids]);
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(merged));
  } catch {
    // 存不了不影響本次同步
  }
  return merged;
}

export function parseCardSyncMessage(value: unknown): CardSyncMessage | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (
    raw.type !== MESSAGE_TYPE ||
    raw.version !== 1 ||
    (raw.kind !== 'ready' && raw.kind !== 'collection') ||
    (raw.source !== 'island' && raw.source !== 'classroom')
  ) {
    return null;
  }
  return {
    type: MESSAGE_TYPE,
    version: 1,
    kind: raw.kind,
    source: raw.source,
    collectedCardIds: cleanSyncedCardIds(raw.collectedCardIds),
  };
}

export function postToIsland(
  kind: CardSyncMessage['kind'],
  collectedCardIds: string[]
): void {
  if (!window.opener || window.opener.closed) return;
  const message: CardSyncMessage = {
    type: MESSAGE_TYPE,
    version: 1,
    kind,
    source: 'classroom',
    collectedCardIds: cleanSyncedCardIds(collectedCardIds),
  };
  // opener 可能是正式版或本機開發版；逐一指定 targetOrigin，
  // 瀏覽器只會投遞給 origin 相符的那一個。
  for (const origin of ELF_ISLAND_ORIGINS) {
    window.opener.postMessage(message, origin);
  }
}
