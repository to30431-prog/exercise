import { GachaCard } from '../../types';

export const GAS_CLOUD_CARD_ENDPOINT =
  'https://script.google.com/macros/s/AKfycbxLKEWXb5EFHV2M2TkiY1fGQ75sY6tehLuc3QFPf1DXTmBgfd0LXQtvtgmZFRXHt5f7/exec';

export const CLOUD_CARD_CACHE_KEY = 'yuchen_cloud_card_cache_v1';
export const CLOUD_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 小時快取有效期
const GET_TIMEOUT_MS = 8000; // 讀取 8 秒逾時
const POST_TIMEOUT_MS = 15000; // 上傳 / 更新 15 秒逾時
const MAX_IMAGE_DIMENSION = 600;
const INITIAL_WEBP_QUALITY = 0.8;
const MAX_IMAGE_BYTES = 80 * 1024; // 80KB 上限

export interface CloudCardCache {
  cards: GachaCard[];
  lastSyncedAt: number;
  lastSyncedTaipei: string;
}

export interface SyncCloudResult {
  cards: GachaCard[];
  cloudCount: number;
  lastSyncedAt: number | null;
  lastSyncedTaipei: string | null;
  fromCache: boolean;
  ok: boolean;
  error?: string;
}

export interface CloudUploadResult {
  ok: boolean;
  card?: GachaCard;
  error?: string;
}

export const formatTaipeiTime = (timestamp: number): string => {
  try {
    return new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
};

// 安全處理 Google Drive 圖片連結，將無法直接用於 <img> 的 /file/d/{id}/view 轉為縮圖連結
const normalizeCloudImageUrl = (rawUrl?: string, fileId?: string): string | undefined => {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return fileId ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w800` : undefined;
  }
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  // 偵測 https://drive.google.com/file/d/<ID>/view 等格式
  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${fileMatch[1]}&sz=w800`;
  }
  // 偵測 https://drive.google.com/open?id=<ID>
  const openMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (openMatch?.[1]) {
    return `https://drive.google.com/thumbnail?id=${openMatch[1]}&sz=w800`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return undefined;
};

const parseApprovedFlag = (val: unknown): boolean => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    return lower === 'true' || lower === '1' || lower === 'yes' || lower === 'approved';
  }
  if (typeof val === 'number') return val !== 0;
  return true;
};

const parseRarity = (val: unknown): 'SSR' | 'SR' | 'R' => {
  const str = String(val || 'SSR').trim().toUpperCase();
  if (str === 'SSR' || str === 'SR' || str === 'R') return str;
  return 'SSR';
};

const parseSeries = (val: unknown): GachaCard['series'] => {
  const str = String(val || 'custom').trim().toLowerCase();
  if (str === 'kuromi' || str === 'jewelry' || str === 'magic' || str === 'custom') {
    return str;
  }
  return 'custom';
};

// 將 GAS 回傳的各種彈性欄位正規化為 GachaCard
const normalizeRawCloudCard = (raw: any, index: number): GachaCard | null => {
  if (!raw || typeof raw !== 'object') return null;

  const fileId = raw.fileId || raw.cloudFileId || raw.driveFileId || undefined;
  const id = String(raw.id || raw.cardId || fileId || `cloud_card_${index}_${Date.now()}`).trim();
  const title = String(raw.title || raw.name || raw.cardName || `雲端魔法卡 #${index + 1}`).trim();
  const rawImg = raw.imageUrl || raw.url || raw.image || raw.thumbnailUrl || raw.src || raw.imageBase64;
  const imageUrl = normalizeCloudImageUrl(rawImg, fileId);

  return {
    id,
    title,
    series: parseSeries(raw.series || (imageUrl ? 'custom' : 'kuromi')),
    rarity: parseRarity(raw.rarity),
    imageUrl,
    emoji: String(raw.emoji || (imageUrl ? '📸' : '✨')),
    description: String(raw.description || raw.desc || '雲端硬碟同步的專屬驚喜收藏卡 ✨'),
    approved: raw.approved !== undefined ? parseApprovedFlag(raw.approved) : true,
    unlocked: false,
    unlockedCount: 0,
    isCloudSynced: true,
    cloudFileId: fileId ? String(fileId) : undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
};

// 帶有 AbortController 逾時保護的 fetch 工具
const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

// 讀取本地雲端卡池快取
export const getCachedCloudCards = (): (CloudCardCache & { isExpired: boolean }) | null => {
  try {
    const raw = localStorage.getItem(CLOUD_CARD_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CloudCardCache;
    if (!parsed || !Array.isArray(parsed.cards) || typeof parsed.lastSyncedAt !== 'number') {
      return null;
    }
    const isExpired = Date.now() - parsed.lastSyncedAt >= CLOUD_CACHE_TTL_MS;
    return {
      ...parsed,
      lastSyncedTaipei: parsed.lastSyncedTaipei || formatTaipeiTime(parsed.lastSyncedAt),
      isExpired,
    };
  } catch {
    return null;
  }
};

export const saveCloudCardCache = (cards: GachaCard[], syncedAt = Date.now()): CloudCardCache => {
  const cache: CloudCardCache = {
    cards,
    lastSyncedAt: syncedAt,
    lastSyncedTaipei: formatTaipeiTime(syncedAt),
  };
  try {
    localStorage.setItem(CLOUD_CARD_CACHE_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn('Cloud card cache save skipped (quota):', e);
  }
  return cache;
};

// 預估 DataURL 的實際位元組大小
const estimateBase64Bytes = (dataUrl: string): number => {
  const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return Math.floor((base64Part.length * 3) / 4);
};

// 前端 Canvas 等比例縮放至最長邊 <= 600px 並轉為 image/webp（品質 0.8，確保 <= 80KB）
export const compressImageToWebP = async (
  source: File | Blob | string,
  maxSide = MAX_IMAGE_DIMENSION,
  initialQuality = INITIAL_WEBP_QUALITY,
  maxBytes = MAX_IMAGE_BYTES
): Promise<string> => {
  const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('圖片載入失敗，無法壓縮'));
      img.src = src;
    });

  let objectUrl: string | null = null;
  try {
    let imgSrc: string;
    if (typeof source === 'string') {
      imgSrc = source;
    } else {
      objectUrl = URL.createObjectURL(source);
      imgSrc = objectUrl;
    }

    const img = await loadImage(imgSrc);
    const origW = img.naturalWidth || img.width || maxSide;
    const origH = img.naturalHeight || img.height || maxSide;

    let scale = Math.min(1, maxSide / Math.max(origW, origH));
    let targetW = Math.max(1, Math.round(origW * scale));
    let targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('瀏覽器不支援 Canvas 2D');
    }

    const renderDataUrl = (w: number, h: number, mime: string, quality: number): string => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL(mime, quality);
    };

    // 測試瀏覽器是否原生支援 image/webp
    let mime = 'image/webp';
    let result = renderDataUrl(targetW, targetH, mime, initialQuality);
    if (!result.startsWith('data:image/webp')) {
      // 極少數不支援 webp 編碼的舊環境改用 jpeg 壓縮避免膨脹為 png
      mime = 'image/jpeg';
      result = renderDataUrl(targetW, targetH, mime, initialQuality);
    }

    // 若超過 80KB，逐步微調壓縮品質並視需要縮小尺寸，確保單張 <= 80KB
    let quality = initialQuality;
    let attempt = 0;
    while (estimateBase64Bytes(result) > maxBytes && attempt < 6) {
      attempt += 1;
      if (quality > 0.45) {
        quality = Math.max(0.42, Number((quality - 0.1).toFixed(2)));
      } else {
        targetW = Math.max(240, Math.round(targetW * 0.85));
        targetH = Math.max(240, Math.round(targetH * 0.85));
      }
      result = renderDataUrl(targetW, targetH, mime, quality);
    }

    return result;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
};

// 從 GAS 取得雲端卡池清單（8 秒逾時，預設優先使用 6 小時本地快取）
export const fetchCloudCards = async (forceRefresh = false): Promise<SyncCloudResult> => {
  const cached = getCachedCloudCards();

  if (!forceRefresh && cached && !cached.isExpired) {
    return {
      cards: cached.cards,
      cloudCount: cached.cards.length,
      lastSyncedAt: cached.lastSyncedAt,
      lastSyncedTaipei: cached.lastSyncedTaipei,
      fromCache: true,
      ok: true,
    };
  }

  try {
    const response = await fetchWithTimeout(
      GAS_CLOUD_CARD_ENDPOINT,
      {
        method: 'GET',
        cache: 'no-store',
      },
      GET_TIMEOUT_MS
    );

    if (!response.ok) {
      throw new Error(`GAS 回傳異常狀態 (${response.status})`);
    }

    const text = await response.text();
    let parsed: any;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('GAS 回傳格式非有效 JSON');
    }

    const rawList: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.cards)
        ? parsed.cards
        : Array.isArray(parsed?.data)
          ? parsed.data
          : Array.isArray(parsed?.items)
            ? parsed.items
            : [];

    const normalized = rawList
      .map((item, idx) => normalizeRawCloudCard(item, idx))
      .filter((c): c is GachaCard => c !== null);

    const savedCache = saveCloudCardCache(normalized, Date.now());

    return {
      cards: normalized,
      cloudCount: normalized.length,
      lastSyncedAt: savedCache.lastSyncedAt,
      lastSyncedTaipei: savedCache.lastSyncedTaipei,
      fromCache: false,
      ok: true,
    };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    const errMsg = isAbort
      ? '連線逾時（超過 8 秒），已自動切換使用本地快取卡池'
      : '暫時無法連線至雲端硬碟，已自動使用本地快取卡池';
    console.warn('[cloudCardService] GET fallback:', err);

    return {
      cards: cached?.cards || [],
      cloudCount: cached?.cards?.length || 0,
      lastSyncedAt: cached?.lastSyncedAt || null,
      lastSyncedTaipei: cached?.lastSyncedTaipei || null,
      fromCache: true,
      ok: false,
      error: errMsg,
    };
  }
};

// 避開 CORS 預檢：以 text/plain;charset=utf-8 送出 JSON 字串到 GAS
const postToGas = async (payload: Record<string, unknown>): Promise<any> => {
  const response = await fetchWithTimeout(
    GAS_CLOUD_CARD_ENDPOINT,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    },
    POST_TIMEOUT_MS
  );

  if (!response.ok) {
    throw new Error(`GAS 寫入失敗 (${response.status})`);
  }

  const text = await response.text();
  if (!text.trim()) return { ok: true };

  try {
    return JSON.parse(text);
  } catch {
    return { ok: true, raw: text };
  }
};

// 上傳單張壓縮後的 WebP 卡片至 GAS Google Drive 圖床（15 秒逾時保護）
export const uploadCardToCloud = async (cardInput: {
  id: string;
  title: string;
  rarity: 'SSR' | 'SR' | 'R';
  series?: GachaCard['series'];
  emoji?: string;
  description?: string;
  approved: boolean;
  imageBase64: string;
}): Promise<CloudUploadResult> => {
  try {
    const pureBase64 = cardInput.imageBase64.includes(',')
      ? cardInput.imageBase64.split(',')[1]
      : cardInput.imageBase64;

    const payload = {
      action: 'upload',
      id: cardInput.id,
      title: cardInput.title,
      name: cardInput.title,
      rarity: cardInput.rarity,
      series: cardInput.series || 'custom',
      emoji: cardInput.emoji || '📸',
      description: cardInput.description || '爸媽專屬上傳的驚喜紀念收藏卡 ✨',
      approved: cardInput.approved,
      mimeType: 'image/webp',
      image: cardInput.imageBase64,
      imageBase64: pureBase64,
      imageData: cardInput.imageBase64,
    };

    const res = await postToGas(payload);
    if (res && (res.ok === false || res.success === false || res.error)) {
      throw new Error(String(res.error || res.message || '雲端儲存回應失敗'));
    }

    const returnedCardData = res?.card || res?.data || res;
    const fileId = returnedCardData?.fileId || returnedCardData?.cloudFileId || res?.fileId;
    const cloudImageUrl =
      normalizeCloudImageUrl(
        returnedCardData?.imageUrl || returnedCardData?.url || res?.imageUrl || res?.url,
        fileId
      ) || cardInput.imageBase64;

    const syncedCard: GachaCard = {
      id: String(returnedCardData?.id || cardInput.id),
      title: cardInput.title,
      series: cardInput.series || 'custom',
      rarity: cardInput.rarity,
      imageUrl: cloudImageUrl,
      emoji: cardInput.emoji || '📸',
      description: cardInput.description || '爸媽專屬上傳的驚喜紀念收藏卡 ✨',
      approved: cardInput.approved,
      unlocked: false,
      unlockedCount: 0,
      isCloudSynced: true,
      cloudFileId: fileId ? String(fileId) : undefined,
      updatedAt: new Date().toISOString(),
    };

    // 同步更新本地 6 小時雲端快取
    const cached = getCachedCloudCards();
    const existingCloud = cached?.cards || [];
    const nextCloud = [syncedCard, ...existingCloud.filter(c => c.id !== syncedCard.id)];
    saveCloudCardCache(nextCloud, Date.now());

    return { ok: true, card: syncedCard };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    console.warn('[cloudCardService] uploadCardToCloud error:', err);
    return {
      ok: false,
      error: isAbort ? '上傳逾時（15秒），卡片已先保存在本機' : err?.message || '雲端上傳失敗，已先保存在本機',
    };
  }
};

// 同步切換雲端卡片的審核狀態（toggleApprove）
export const toggleCloudCardApprove = async (
  card: GachaCard,
  nextApproved: boolean
): Promise<{ ok: boolean; error?: string }> => {
  try {
    const res = await postToGas({
      action: 'toggleApprove',
      id: card.id,
      fileId: card.cloudFileId || card.id,
      title: card.title,
      approved: nextApproved,
    });

    if (res && (res.ok === false || res.success === false || res.error)) {
      throw new Error(String(res.error || '雲端審核狀態更新失敗'));
    }

    const cached = getCachedCloudCards();
    if (cached) {
      const updated = cached.cards.map(c =>
        c.id === card.id ? { ...c, approved: nextApproved } : c
      );
      saveCloudCardCache(updated, cached.lastSyncedAt);
    }

    return { ok: true };
  } catch (err: any) {
    console.warn('[cloudCardService] toggleApprove error:', err);
    return {
      ok: false,
      error: err?.name === 'AbortError' ? '雲端更新逾時（已先更新本機狀態）' : '雲端更新失敗（已先更新本機狀態）',
    };
  }
};

// 同步刪除雲端卡片（delete）
export const deleteCloudCard = async (
  card: GachaCard
): Promise<{ ok: boolean; error?: string }> => {
  try {
    const res = await postToGas({
      action: 'delete',
      id: card.id,
      fileId: card.cloudFileId || card.id,
      title: card.title,
    });

    if (res && (res.ok === false || res.success === false || res.error)) {
      throw new Error(String(res.error || '雲端刪除失敗'));
    }

    const cached = getCachedCloudCards();
    if (cached) {
      const updated = cached.cards.filter(c => c.id !== card.id);
      saveCloudCardCache(updated, cached.lastSyncedAt);
    }

    return { ok: true };
  } catch (err: any) {
    console.warn('[cloudCardService] deleteCloudCard error:', err);
    return {
      ok: false,
      error: err?.name === 'AbortError' ? '雲端刪除逾時（已先從本機移除）' : '雲端刪除失敗（已先從本機移除）',
    };
  }
};

// 合併雲端卡片與本地卡片：保留雨晨已解鎖進度、保留本地預設與未同步卡片、同步雲端審核與刪除狀態
export const mergeCloudAndLocalCards = (
  localCards: GachaCard[],
  cloudCards: GachaCard[],
  cloudFetchSucceeded: boolean
): GachaCard[] => {
  if (!cloudFetchSucceeded && cloudCards.length === 0) {
    return localCards;
  }

  const localById = new Map<string, GachaCard>();
  const localByTitle = new Map<string, GachaCard>();
  localCards.forEach(c => {
    localById.set(c.id, c);
    localByTitle.set(c.title.trim(), c);
  });

  const mergedCloudIds = new Set<string>();
  const mergedCloudTitles = new Set<string>();

  const mergedCloudCards: GachaCard[] = cloudCards.map(cloud => {
    const matchedLocal = localById.get(cloud.id) || localByTitle.get(cloud.title.trim());
    mergedCloudIds.add(cloud.id);
    if (matchedLocal) {
      mergedCloudIds.add(matchedLocal.id);
    }
    mergedCloudTitles.add(cloud.title.trim());

    return {
      ...cloud,
      unlocked: matchedLocal ? matchedLocal.unlocked : cloud.unlocked,
      unlockedCount: matchedLocal ? matchedLocal.unlockedCount : cloud.unlockedCount,
      unlockedAt: matchedLocal ? matchedLocal.unlockedAt : cloud.unlockedAt,
      isCloudSynced: true,
    };
  });

  // 保留本地尚未同步的卡片與內建預設卡片；若先前標記為 isCloudSynced 但已不在最新雲端清單中，表示已被他機刪除
  const remainingLocal = localCards.filter(local => {
    if (mergedCloudIds.has(local.id) || mergedCloudTitles.has(local.title.trim())) {
      return false;
    }
    if (cloudFetchSucceeded && local.isCloudSynced) {
      return false;
    }
    return true;
  });

  return [...mergedCloudCards, ...remainingLocal];
};
