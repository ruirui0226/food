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
import {idbDelete, idbGet, idbGetAll, idbPut, STORES} from './indexedDb';
import {DEFAULT_SETTINGS, ensureInitialized} from './seedData';

export const settingsRepo = {
  async get(): Promise<AppSettings> {
    return ensureInitialized();
  },
  async save(patch: Partial<AppSettings>): Promise<AppSettings> {
    const current = await ensureInitialized();
    const next: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...current,
      ...patch,
      id: 'app_settings',
      updatedAt: new Date().toISOString(),
    };
    await idbPut(STORES.SETTINGS, next);
    return next;
  },
};

export const inspirationsRepo = {
  async list(): Promise<Inspiration[]> {
    const all = await idbGetAll<Inspiration>(STORES.INSPIRATIONS);
    return all
      .filter((item) => !item.isDeleted)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async save(item: Inspiration): Promise<void> {
    await idbPut(STORES.INSPIRATIONS, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.INSPIRATIONS, id);
  },
};

export const recipesRepo = {
  async list(): Promise<Recipe[]> {
    const all = await idbGetAll<Recipe>(STORES.RECIPES);
    return all
      .filter((item) => !item.isDeleted)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async get(id: string): Promise<Recipe | undefined> {
    return idbGet<Recipe>(STORES.RECIPES, id);
  },
  async save(item: Recipe): Promise<void> {
    await idbPut(STORES.RECIPES, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.RECIPES, id);
  },
};

export const pantryRepo = {
  async list(): Promise<PantryItem[]> {
    const all = await idbGetAll<PantryItem>(STORES.PANTRY_ITEMS);
    return all
      .filter((item) => !item.isDeleted)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async save(item: PantryItem): Promise<void> {
    await idbPut(STORES.PANTRY_ITEMS, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.PANTRY_ITEMS, id);
  },
};

export const shoppingListRepo = {
  async list(): Promise<ShoppingListItem[]> {
    const all = await idbGetAll<ShoppingListItem>(STORES.SHOPPING_LIST);
    return all.sort((a, b) => Number(a.checked) - Number(b.checked));
  },
  async save(item: ShoppingListItem): Promise<void> {
    await idbPut(STORES.SHOPPING_LIST, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.SHOPPING_LIST, id);
  },
};

export const cookSessionsRepo = {
  async list(): Promise<CookSession[]> {
    const all = await idbGetAll<CookSession>(STORES.COOK_SESSIONS);
    return all.sort((a, b) => b.cookedAt.localeCompare(a.cookedAt));
  },
  async save(item: CookSession): Promise<void> {
    await idbPut(STORES.COOK_SESSIONS, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.COOK_SESSIONS, id);
  },
};

export const skillsRepo = {
  async list(): Promise<Skill[]> {
    await ensureInitialized();
    return idbGetAll<Skill>(STORES.SKILLS);
  },
  async save(item: Skill): Promise<void> {
    await idbPut(STORES.SKILLS, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.SKILLS, id);
  },
};

export const challengesRepo = {
  async list(): Promise<WeeklyChallenge[]> {
    const all = await idbGetAll<WeeklyChallenge>(STORES.WEEKLY_CHALLENGES);
    return all.sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
  },
  async save(item: WeeklyChallenge): Promise<void> {
    await idbPut(STORES.WEEKLY_CHALLENGES, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.WEEKLY_CHALLENGES, id);
  },
};

export const screenTimeRepo = {
  async list(): Promise<ScreenTimeLog[]> {
    const all = await idbGetAll<ScreenTimeLog>(STORES.SCREEN_TIME_LOGS);
    return all.sort((a, b) => b.date.localeCompare(a.date));
  },
  async save(item: ScreenTimeLog): Promise<void> {
    await idbPut(STORES.SCREEN_TIME_LOGS, item);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.SCREEN_TIME_LOGS, id);
  },
};

export const mediaRepo = {
  async list(): Promise<MediaAsset[]> {
    return idbGetAll<MediaAsset>(STORES.MEDIA_ASSETS);
  },
  async get(id: string): Promise<MediaAsset | undefined> {
    return idbGet<MediaAsset>(STORES.MEDIA_ASSETS, id);
  },
  async save(asset: MediaAsset): Promise<void> {
    await idbPut(STORES.MEDIA_ASSETS, asset);
  },
  async remove(id: string): Promise<void> {
    await idbDelete(STORES.MEDIA_ASSETS, id);
  },
};
