const DB_NAME = 'made_by_me_db';
const DB_VERSION = 1;

export const STORES = {
  INSPIRATIONS: 'inspirations',
  RECIPES: 'recipes',
  PANTRY_ITEMS: 'pantryItems',
  SHOPPING_LIST: 'shoppingListItems',
  COOK_SESSIONS: 'cookSessions',
  SKILLS: 'skills',
  WEEKLY_CHALLENGES: 'weeklyChallenges',
  SCREEN_TIME_LOGS: 'screenTimeLogs',
  MEDIA_ASSETS: 'mediaAssets',
  SETTINGS: 'settings',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB 本地存储。'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.INSPIRATIONS)) {
        const store = db.createObjectStore(STORES.INSPIRATIONS, {keyPath: 'id'});
        store.createIndex('updatedAt', 'updatedAt', {unique: false});
        store.createIndex('status', 'status', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.RECIPES)) {
        const store = db.createObjectStore(STORES.RECIPES, {keyPath: 'id'});
        store.createIndex('updatedAt', 'updatedAt', {unique: false});
        store.createIndex('parentRecipeId', 'parentRecipeId', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.PANTRY_ITEMS)) {
        const store = db.createObjectStore(STORES.PANTRY_ITEMS, {keyPath: 'id'});
        store.createIndex('category', 'category', {unique: false});
        store.createIndex('expiryDate', 'expiryDate', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.SHOPPING_LIST)) {
        db.createObjectStore(STORES.SHOPPING_LIST, {keyPath: 'id'});
      }

      if (!db.objectStoreNames.contains(STORES.COOK_SESSIONS)) {
        const store = db.createObjectStore(STORES.COOK_SESSIONS, {keyPath: 'id'});
        store.createIndex('recipeId', 'recipeId', {unique: false});
        store.createIndex('cookedAt', 'cookedAt', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.SKILLS)) {
        const store = db.createObjectStore(STORES.SKILLS, {keyPath: 'id'});
        store.createIndex('domain', 'domain', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.WEEKLY_CHALLENGES)) {
        db.createObjectStore(STORES.WEEKLY_CHALLENGES, {keyPath: 'id'});
      }

      if (!db.objectStoreNames.contains(STORES.SCREEN_TIME_LOGS)) {
        const store = db.createObjectStore(STORES.SCREEN_TIME_LOGS, {keyPath: 'id'});
        store.createIndex('date', 'date', {unique: false});
      }

      if (!db.objectStoreNames.contains(STORES.MEDIA_ASSETS)) {
        db.createObjectStore(STORES.MEDIA_ASSETS, {keyPath: 'id'});
      }

      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, {keyPath: 'id'});
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('无法打开本地手账数据库，请检查浏览器存储权限。'));
    };
  });

  return dbPromise;
}

export async function idbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error ?? new Error(`读取 ${storeName} 失败`));
  });
}

export async function idbGet<T>(storeName: StoreName, key: string): Promise<T | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error ?? new Error(`查询 ${storeName} 失败`));
  });
}

export async function idbPut<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`写入 ${storeName} 失败`));
  });
}

export async function idbBulkPut<T>(storeName: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const v of values) {
      store.put(v);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`批量写入 ${storeName} 失败`));
  });
}

export async function idbDelete(storeName: StoreName, key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`删除 ${storeName} 失败`));
  });
}

export async function idbClearStore(storeName: StoreName): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(`清空 ${storeName} 失败`));
  });
}
