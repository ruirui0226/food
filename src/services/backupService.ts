import {idbBulkPut, idbClearStore, idbGetAll, STORES} from '../db/indexedDb';
import {ensureInitialized} from '../db/seedData';
import type {
  AppSettings,
  CookSession,
  Inspiration,
  MediaAsset,
  PantryItem,
  Recipe,
  ScreenTimeLog,
  ShoppingListItem,
  Skill,
  WeeklyChallenge,
} from '../types/models';

interface SerializedMediaAsset {
  id: string;
  mimeType: string;
  fileName: string;
  byteSize: number;
  kind: 'image' | 'audio' | 'video';
  createdAt: string;
  base64Data: string;
}

export interface MadeByMeBackupPayload {
  schemaVersion: 1;
  app: 'Made by Me';
  exportedAt: string;
  data: {
    settings: AppSettings[];
    inspirations: Inspiration[];
    recipes: Recipe[];
    pantryItems: PantryItem[];
    shoppingListItems: ShoppingListItem[];
    cookSessions: CookSession[];
    skills: Skill[];
    weeklyChallenges: WeeklyChallenge[];
    screenTimeLogs: ScreenTimeLog[];
    mediaAssets: SerializedMediaAsset[];
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = reader.result;
      if (typeof res === 'string') {
        const commaIdx = res.indexOf(',');
        resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
      } else {
        reject(new Error('媒体文件编码失败'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('媒体读取失败'));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], {type: mimeType});
}

export async function exportFullBackupJson(): Promise<string> {
  const [
    settings,
    inspirations,
    recipes,
    pantryItems,
    shoppingListItems,
    cookSessions,
    skills,
    weeklyChallenges,
    screenTimeLogs,
    mediaAssets,
  ] = await Promise.all([
    idbGetAll<AppSettings>(STORES.SETTINGS),
    idbGetAll<Inspiration>(STORES.INSPIRATIONS),
    idbGetAll<Recipe>(STORES.RECIPES),
    idbGetAll<PantryItem>(STORES.PANTRY_ITEMS),
    idbGetAll<ShoppingListItem>(STORES.SHOPPING_LIST),
    idbGetAll<CookSession>(STORES.COOK_SESSIONS),
    idbGetAll<Skill>(STORES.SKILLS),
    idbGetAll<WeeklyChallenge>(STORES.WEEKLY_CHALLENGES),
    idbGetAll<ScreenTimeLog>(STORES.SCREEN_TIME_LOGS),
    idbGetAll<MediaAsset>(STORES.MEDIA_ASSETS),
  ]);

  const serializedMedia: SerializedMediaAsset[] = [];
  for (const asset of mediaAssets) {
    const base64Data = await blobToBase64(asset.blob);
    serializedMedia.push({
      id: asset.id,
      mimeType: asset.mimeType,
      fileName: asset.fileName,
      byteSize: asset.byteSize,
      kind: asset.kind,
      createdAt: asset.createdAt,
      base64Data,
    });
  }

  const payload: MadeByMeBackupPayload = {
    schemaVersion: 1,
    app: 'Made by Me',
    exportedAt: new Date().toISOString(),
    data: {
      settings,
      inspirations,
      recipes,
      pantryItems,
      shoppingListItems,
      cookSessions,
      skills,
      weeklyChallenges,
      screenTimeLogs,
      mediaAssets: serializedMedia,
    },
  };

  return JSON.stringify(payload, null, 2);
}

export async function restoreFullBackupJson(rawJson: string): Promise<{restoredItems: number}> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('备份文件格式无效，无法解析 JSON。');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as MadeByMeBackupPayload).app !== 'Made by Me' ||
    (parsed as MadeByMeBackupPayload).schemaVersion !== 1 ||
    !(parsed as MadeByMeBackupPayload).data
  ) {
    throw new Error('该文件不是有效的 Made by Me 备份文件。');
  }

  const {data} = parsed as MadeByMeBackupPayload;

  await Promise.all([
    idbClearStore(STORES.SETTINGS),
    idbClearStore(STORES.INSPIRATIONS),
    idbClearStore(STORES.RECIPES),
    idbClearStore(STORES.PANTRY_ITEMS),
    idbClearStore(STORES.SHOPPING_LIST),
    idbClearStore(STORES.COOK_SESSIONS),
    idbClearStore(STORES.SKILLS),
    idbClearStore(STORES.WEEKLY_CHALLENGES),
    idbClearStore(STORES.SCREEN_TIME_LOGS),
    idbClearStore(STORES.MEDIA_ASSETS),
  ]);

  const restoredMedia: MediaAsset[] = (data.mediaAssets ?? []).map((m) => ({
    id: m.id,
    mimeType: m.mimeType,
    fileName: m.fileName,
    byteSize: m.byteSize,
    kind: m.kind,
    createdAt: m.createdAt,
    blob: base64ToBlob(m.base64Data, m.mimeType),
  }));

  await Promise.all([
    idbBulkPut(STORES.SETTINGS, data.settings ?? []),
    idbBulkPut(STORES.INSPIRATIONS, data.inspirations ?? []),
    idbBulkPut(STORES.RECIPES, data.recipes ?? []),
    idbBulkPut(STORES.PANTRY_ITEMS, data.pantryItems ?? []),
    idbBulkPut(STORES.SHOPPING_LIST, data.shoppingListItems ?? []),
    idbBulkPut(STORES.COOK_SESSIONS, data.cookSessions ?? []),
    idbBulkPut(STORES.SKILLS, data.skills ?? []),
    idbBulkPut(STORES.WEEKLY_CHALLENGES, data.weeklyChallenges ?? []),
    idbBulkPut(STORES.SCREEN_TIME_LOGS, data.screenTimeLogs ?? []),
    idbBulkPut(STORES.MEDIA_ASSETS, restoredMedia),
  ]);

  await ensureInitialized();

  const restoredItems =
    (data.inspirations?.length ?? 0) +
    (data.recipes?.length ?? 0) +
    (data.pantryItems?.length ?? 0) +
    (data.cookSessions?.length ?? 0);

  return {restoredItems};
}
