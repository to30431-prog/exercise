import {
  RewardCardItem,
  WishCardRecord,
  WishCardStatus,
  WishSyncEvent,
} from '../types';
import { postMessageToIsland } from './cardCollectionSync';
import {
  LEGACY_REWARD_TEMPLATE_MAP,
  WISH_CARD_CATALOG_BY_ID,
} from './wishCardCatalog';

// 精靈島 ↔ 雨晨魔法教室願望卡同步（wish-sync v1，教室端）。
// 券包帳本在精靈島端：島上混抽抽到願望卡後以 wallet 訊息送權威紀錄過來；
// 教室的「使用 / 家長核銷 / 舊資料遷移 / 家長發放」先樂觀更新本機快取，
// 事件進 outbox 送島上，島上以 eventId 去重並在 wallet 的 ackEventIds 回覆。
// 握手沿用 cardCollectionSync：origin 鎖定島上 origins、rememberIslandWindow
// 記住 event.source 回覆，不依賴 window.opener。

export const WISH_SYNC_MESSAGE_TYPE = 'elf-island-wish-sync';

export const WISH_WALLET_CACHE_KEY = 'wishWalletCache';
export const WISH_SYNC_OUTBOX_KEY = 'wishSyncOutbox';
export const WISH_HISTORY_REDEEMED_KEY = 'wishHistoryRedeemed';
export const WISH_MIGRATION_DONE_KEY = 'wishMigrationV1Done';

const MAX_RECORDS = 1000;
const MAX_OUTBOX = 500;
const MAX_MIGRATE_COUNT = 100;

export interface WishWalletMessage {
  records: WishCardRecord[];
  ackEventIds: string[];
}

export interface WishTemplateCounts {
  pending: number;
  requested: number;
  redeemed: number;
}

function isWishStatus(value: unknown): value is WishCardStatus {
  return value === 'pending' || value === 'requested' || value === 'redeemed';
}

export function cleanWishRecords(value: unknown): WishCardRecord[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const records: WishCardRecord[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (
      typeof item.recordId !== 'string' ||
      !item.recordId ||
      typeof item.templateId !== 'string' ||
      !item.templateId ||
      !isWishStatus(item.status) ||
      seen.has(item.recordId)
    ) {
      continue;
    }
    seen.add(item.recordId);
    records.push({
      recordId: item.recordId,
      templateId: item.templateId,
      name: typeof item.name === 'string' && item.name ? item.name : item.templateId,
      emoji: typeof item.emoji === 'string' && item.emoji ? item.emoji : '🎁',
      status: item.status,
      wonTimestamp:
        typeof item.wonTimestamp === 'number' && Number.isFinite(item.wonTimestamp)
          ? item.wonTimestamp
          : 0,
    });
    if (records.length >= MAX_RECORDS) break;
  }
  return records;
}

export function cleanWishEvents(value: unknown): WishSyncEvent[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const events: WishSyncEvent[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    if (
      typeof item.eventId !== 'string' ||
      !item.eventId ||
      (item.type !== 'use' && item.type !== 'redeem' && item.type !== 'migrate') ||
      seen.has(item.eventId)
    ) {
      continue;
    }
    seen.add(item.eventId);
    const event: WishSyncEvent = {
      eventId: item.eventId,
      type: item.type,
      createdAt:
        typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? item.createdAt
          : 0,
    };
    if (typeof item.recordId === 'string' && item.recordId) event.recordId = item.recordId;
    if (typeof item.templateId === 'string' && item.templateId) event.templateId = item.templateId;
    if (typeof item.name === 'string' && item.name) event.name = item.name;
    if (typeof item.emoji === 'string' && item.emoji) event.emoji = item.emoji;
    if (isWishStatus(item.status)) event.status = item.status;
    if (typeof item.count === 'number' && Number.isFinite(item.count)) {
      event.count = Math.max(0, Math.min(MAX_MIGRATE_COUNT, Math.floor(item.count)));
    }
    events.push(event);
    if (events.length >= MAX_OUTBOX) break;
  }
  return events;
}

// 島 → 教室 wallet 訊息解析（origin 檢查由呼叫端比照收藏同步先做）。
export function parseWishWalletMessage(value: unknown): WishWalletMessage | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (
    raw.type !== WISH_SYNC_MESSAGE_TYPE ||
    raw.version !== 1 ||
    raw.kind !== 'wallet' ||
    raw.source !== 'island'
  ) {
    return null;
  }
  return {
    records: cleanWishRecords(raw.records),
    ackEventIds: Array.isArray(raw.ackEventIds)
      ? raw.ackEventIds.filter(
          (id): id is string => typeof id === 'string' && Boolean(id)
        )
      : [],
  };
}

export function buildWishEventsMessage(events: WishSyncEvent[]) {
  return {
    type: WISH_SYNC_MESSAGE_TYPE,
    version: 1 as const,
    kind: 'events' as const,
    source: 'classroom' as const,
    events,
  };
}

export function postWishEvents(events: WishSyncEvent[]): void {
  if (events.length === 0) return;
  postMessageToIsland(buildWishEventsMessage(events));
}

// ---- 本機快取 / outbox / 歷史（localStorage） ----

function loadJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 存不了不影響本次顯示與同步
  }
}

export function loadWishWalletCache(): WishCardRecord[] {
  return cleanWishRecords(loadJson(WISH_WALLET_CACHE_KEY));
}

export function saveWishWalletCache(records: WishCardRecord[]): void {
  saveJson(WISH_WALLET_CACHE_KEY, cleanWishRecords(records));
}

export function loadWishOutbox(): WishSyncEvent[] {
  return cleanWishEvents(loadJson(WISH_SYNC_OUTBOX_KEY));
}

export function saveWishOutbox(events: WishSyncEvent[]): void {
  saveJson(WISH_SYNC_OUTBOX_KEY, cleanWishEvents(events));
}

export function loadWishHistoryRedeemed(): Record<string, number> {
  const raw = loadJson(WISH_HISTORY_REDEEMED_KEY);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const history: Record<string, number> = {};
  for (const [templateId, count] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
      history[templateId] = Math.floor(count);
    }
  }
  return history;
}

export function saveWishHistoryRedeemed(history: Record<string, number>): void {
  saveJson(WISH_HISTORY_REDEEMED_KEY, history);
}

export function isWishMigrationDone(): boolean {
  try {
    return localStorage.getItem(WISH_MIGRATION_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWishMigrationDone(): void {
  try {
    localStorage.setItem(WISH_MIGRATION_DONE_KEY, '1');
  } catch {
    // 旗標存不了時靠 deterministic eventId / recordId 去重防重複遷移
  }
}

// ---- 事件與樂觀更新（純函式） ----

export function makeWishEventId(now: number, random: string): string {
  return `cls-${now}-${random}`;
}

function randomSuffix(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function enqueueWishEvents(
  outbox: WishSyncEvent[],
  events: WishSyncEvent[]
): WishSyncEvent[] {
  return cleanWishEvents([...outbox, ...events]);
}

export function removeAckedWishEvents(
  outbox: WishSyncEvent[],
  ackEventIds: string[]
): WishSyncEvent[] {
  if (ackEventIds.length === 0) return outbox;
  const acked = new Set(ackEventIds);
  return outbox.filter(event => !acked.has(event.eventId));
}

export function countWishByTemplate(
  records: WishCardRecord[]
): Record<string, WishTemplateCounts> {
  const counts: Record<string, WishTemplateCounts> = {};
  for (const record of records) {
    const entry =
      counts[record.templateId] ||
      (counts[record.templateId] = { pending: 0, requested: 0, redeemed: 0 });
    entry[record.status] += 1;
  }
  return counts;
}

function earliestRecord(
  records: WishCardRecord[],
  templateId: string,
  status: WishCardStatus
): WishCardRecord | null {
  const candidates = records
    .filter(r => r.templateId === templateId && r.status === status)
    .sort(
      (a, b) =>
        a.wonTimestamp - b.wonTimestamp || a.recordId.localeCompare(b.recordId)
    );
  return candidates[0] || null;
}

function setRecordStatus(
  records: WishCardRecord[],
  recordId: string,
  status: WishCardStatus
): WishCardRecord[] {
  return records.map(r => (r.recordId === recordId ? { ...r, status } : r));
}

// 雨晨按「使用這張」：持有中一張變待實現，產生 use 事件。
export function applyUseWishCard(
  records: WishCardRecord[],
  templateId: string,
  now: number = Date.now(),
  random: string = randomSuffix()
): { records: WishCardRecord[]; event: WishSyncEvent } | null {
  const target = earliestRecord(records, templateId, 'pending');
  if (!target) return null;
  return {
    records: setRecordStatus(records, target.recordId, 'requested'),
    event: {
      eventId: makeWishEventId(now, random),
      type: 'use',
      recordId: target.recordId,
      templateId: target.templateId,
      name: target.name,
      emoji: target.emoji,
      createdAt: now,
    },
  };
}

// 家長打勾核銷一張待實現：變已實現，產生 redeem 事件。
export function applyRedeemWishCard(
  records: WishCardRecord[],
  recordId: string,
  now: number = Date.now(),
  random: string = randomSuffix()
): { records: WishCardRecord[]; event: WishSyncEvent } | null {
  const target = records.find(r => r.recordId === recordId);
  if (!target || target.status !== 'requested') return null;
  return {
    records: setRecordStatus(records, target.recordId, 'redeemed'),
    event: {
      eventId: makeWishEventId(now, random),
      type: 'redeem',
      recordId: target.recordId,
      templateId: target.templateId,
      name: target.name,
      emoji: target.emoji,
      createdAt: now,
    },
  };
}

// 家長手動發放一張自訂願望：以 migrate 事件（status pending）進券包，
// 自訂願望不進精靈島抽獎池。
export function applyGrantWishCard(
  records: WishCardRecord[],
  definition: { templateId: string; name: string; emoji: string },
  now: number = Date.now(),
  random: string = randomSuffix()
): { records: WishCardRecord[]; event: WishSyncEvent } {
  const event: WishSyncEvent = {
    eventId: makeWishEventId(now, random),
    type: 'migrate',
    templateId: definition.templateId,
    name: definition.name,
    emoji: definition.emoji,
    status: 'pending',
    count: 1,
    createdAt: now,
  };
  const record: WishCardRecord = {
    recordId: `${event.eventId}-0`,
    templateId: definition.templateId,
    name: definition.name,
    emoji: definition.emoji,
    status: 'pending',
    wonTimestamp: now,
  };
  return { records: [...records, record], event };
}

// ---- 舊資料一次性遷移（冪等） ----

export interface LegacyWishMigrationPlan {
  events: WishSyncEvent[];
  records: WishCardRecord[];
  historyRedeemed: Record<string, number>;
}

// 舊 rewardCards → 願望卡：
// pendingCount = pendingRedeem ? 1 : 0
// available = max(0, unlockedCount - redeemedCount - pendingCount)
// redeemedCount 保留為歷史已實現（不產生 redeemed 紀錄，避免與島上重複）。
// available 張以 migrate status pending、pendingCount 張以 status requested
// 送島上，eventId deterministic，島上與本機重跑都不會重複入帳。
export function planLegacyWishMigration(
  rewardCards: RewardCardItem[],
  now: number = Date.now()
): LegacyWishMigrationPlan {
  const events: WishSyncEvent[] = [];
  const records: WishCardRecord[] = [];
  const historyRedeemed: Record<string, number> = {};

  for (const card of rewardCards) {
    const templateId = LEGACY_REWARD_TEMPLATE_MAP[card.id] || card.id;
    const catalogItem = WISH_CARD_CATALOG_BY_ID[templateId];
    const name = catalogItem ? catalogItem.name : card.title;
    const emoji = catalogItem ? catalogItem.emoji : card.emoji || '🎁';
    const pendingCount = card.pendingRedeem ? 1 : 0;
    const redeemedCount = Math.max(0, Math.floor(card.redeemedCount || 0));
    const available = Math.max(
      0,
      Math.floor(card.unlockedCount || 0) - redeemedCount - pendingCount
    );

    if (redeemedCount > 0) {
      historyRedeemed[templateId] =
        (historyRedeemed[templateId] || 0) + redeemedCount;
    }

    if (available > 0) {
      const eventId = `mig-${card.id}-held`;
      events.push({
        eventId,
        type: 'migrate',
        templateId,
        name,
        emoji,
        status: 'pending',
        count: available,
        createdAt: now,
      });
      for (let i = 0; i < available; i += 1) {
        records.push({
          recordId: `${eventId}-${i}`,
          templateId,
          name,
          emoji,
          status: 'pending',
          wonTimestamp: now,
        });
      }
    }

    if (pendingCount > 0) {
      const eventId = `mig-${card.id}-req`;
      events.push({
        eventId,
        type: 'migrate',
        templateId,
        name,
        emoji,
        status: 'requested',
        count: pendingCount,
        createdAt: now,
      });
      for (let i = 0; i < pendingCount; i += 1) {
        records.push({
          recordId: `${eventId}-${i}`,
          templateId,
          name,
          emoji,
          status: 'requested',
          wonTimestamp: now,
        });
      }
    }
  }

  return { events, records, historyRedeemed };
}

// 歷史已實現只來自舊資料遷移、之後不再增加，用 max 合併可冪等重跑不重複計。
export function mergeWishHistoryRedeemed(
  existing: Record<string, number>,
  migrated: Record<string, number>
): Record<string, number> {
  const merged = { ...existing };
  for (const [templateId, count] of Object.entries(migrated)) {
    merged[templateId] = Math.max(merged[templateId] || 0, count);
  }
  return merged;
}

export function mergeWishRecords(
  existing: WishCardRecord[],
  incoming: WishCardRecord[]
): WishCardRecord[] {
  return cleanWishRecords([...existing, ...incoming]);
}

// ---- wallet 權威覆蓋 + 未 ack 事件樂觀重套 ----

function reapplyUnackedEvent(
  records: WishCardRecord[],
  event: WishSyncEvent
): WishCardRecord[] {
  if (event.type === 'migrate') {
    if (!event.templateId || !event.status) return records;
    const count = Math.max(0, Math.min(MAX_MIGRATE_COUNT, event.count || 0));
    const placeholders: WishCardRecord[] = [];
    for (let i = 0; i < count; i += 1) {
      placeholders.push({
        recordId: `${event.eventId}-${i}`,
        templateId: event.templateId,
        name: event.name || event.templateId,
        emoji: event.emoji || '🎁',
        status: event.status,
        wonTimestamp: event.createdAt,
      });
    }
    return mergeWishRecords(records, placeholders);
  }

  const fromStatus: WishCardStatus = event.type === 'use' ? 'pending' : 'requested';
  const toStatus: WishCardStatus = event.type === 'use' ? 'requested' : 'redeemed';
  const byId = event.recordId
    ? records.find(r => r.recordId === event.recordId)
    : undefined;
  if (byId) {
    return byId.status === fromStatus
      ? setRecordStatus(records, byId.recordId, toStatus)
      : records;
  }
  // 本機樂觀紀錄 id（遷移/發放 placeholder）島上入帳後會換成島上 recordId，
  // 找不到原 id 時以 templateId 找最早一張同狀態的先樂觀顯示，等 ack 權威覆蓋。
  if (!event.templateId) return records;
  const fallback = earliestRecord(records, event.templateId, fromStatus);
  return fallback
    ? setRecordStatus(records, fallback.recordId, toStatus)
    : records;
}

// 收到島上 wallet：records 為權威、ackEventIds 從 outbox 移除；
// 尚未 ack 的事件（例如遷移還沒入帳）重套樂觀顯示，避免券包閃退消失。
export function applyWishWalletMessage(
  wallet: WishWalletMessage,
  outbox: WishSyncEvent[]
): { records: WishCardRecord[]; outbox: WishSyncEvent[] } {
  const remaining = removeAckedWishEvents(outbox, wallet.ackEventIds);
  let records = cleanWishRecords(wallet.records);
  for (const event of remaining) {
    records = reapplyUnackedEvent(records, event);
  }
  return { records, outbox: remaining };
}
