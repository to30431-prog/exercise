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
// 2026-12-16 修復標記：ready 帶收藏 + 以 event.source 回覆（opener 被切斷也能同步）。
export const CARD_SYNC_FIX_MARKER = 'ready-merge-event-source-v2';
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
  syncFix?: string;
}

// 本機收藏與島上已知收藏不同才需要回傳；相同就不回，避免訊息迴圈。
export function shouldSendCollection(
  localIds: string[],
  islandKnownIds: string[]
): boolean {
  const local = cleanSyncedCardIds(localIds);
  const known = new Set(cleanSyncedCardIds(islandKnownIds));
  return local.some((id) => !known.has(id));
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
  // custom_card_ 前綴就是家長自製卡；即使本機紀錄缺雲端旗標
  // （例如舊快取合併後旗標遺失），已解鎖的仍要算收藏送出。
  return (
    !SYSTEM_DEFAULT_CARD_IDS.has(card.id) &&
    (card.id.startsWith('custom_card_') ||
      card.isCloudSynced === true ||
      Boolean(card.cloudFileId))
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

// 記住送訊息來的精靈島視窗（event.source + event.origin）。
// 教室分頁若先前已存在或 opener 被切斷，window.opener 會是 null，
// 只靠 opener 回傳會讓收藏直接消失；event.source 是可靠的回覆路徑。
let islandWindow: Window | null = null;
let islandOrigin: string | null = null;

export function rememberIslandWindow(
  source: unknown,
  origin: string
): boolean {
  if (!ELF_ISLAND_ORIGINS.has(origin)) return false;
  if (!source || typeof source !== 'object') return false;
  const candidate = source as Window;
  if (typeof candidate.postMessage !== 'function') return false;
  islandWindow = candidate;
  islandOrigin = origin;
  return true;
}

export function hasIslandTarget(): boolean {
  if (islandWindow && !islandWindow.closed) return true;
  return (
    typeof window !== 'undefined' &&
    Boolean(window.opener) &&
    !window.opener.closed
  );
}

export function buildCardSyncMessage(
  kind: CardSyncMessage['kind'],
  collectedCardIds: string[]
): CardSyncMessage {
  return {
    type: MESSAGE_TYPE,
    version: 1,
    kind,
    source: 'classroom',
    collectedCardIds: cleanSyncedCardIds(collectedCardIds),
    syncFix: CARD_SYNC_FIX_MARKER,
  };
}

// 通用島上訊息投遞（收藏同步與願望卡 wish-sync 共用同一握手路徑）。
export function postMessageToIsland(message: unknown): void {
  // 優先回覆實際送訊息來的島上視窗（精確 origin）。
  if (islandWindow && islandOrigin && !islandWindow.closed) {
    islandWindow.postMessage(message, islandOrigin);
    return;
  }
  // 備援：剛由島上開啟、還沒收到島上訊息時用 opener；
  // opener 可能是正式版或本機開發版，逐一指定 targetOrigin，
  // 瀏覽器只會投遞給 origin 相符的那一個。
  if (typeof window === 'undefined' || !window.opener || window.opener.closed) {
    return;
  }
  for (const origin of ELF_ISLAND_ORIGINS) {
    window.opener.postMessage(message, origin);
  }
}

export function postToIsland(
  kind: CardSyncMessage['kind'],
  collectedCardIds: string[]
): void {
  postMessageToIsland(buildCardSyncMessage(kind, collectedCardIds));
}
