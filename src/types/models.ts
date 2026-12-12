export type MainTab = 'home' | 'inspiration' | 'create' | 'pantry' | 'journal';

export type SubView =
  | 'main'
  | 'skills'
  | 'challenges'
  | 'achievements'
  | 'settings';

export type PantryCategory =
  | '面粉和淀粉'
  | '糖类'
  | '乳制品'
  | '鸡蛋'
  | '水果'
  | '蔬菜'
  | '肉类'
  | '海鲜'
  | '巧克力'
  | '坚果'
  | '调味品'
  | '饮品材料'
  | '烘焙材料'
  | '其他';

export const PANTRY_CATEGORIES: PantryCategory[] = [
  '面粉和淀粉',
  '糖类',
  '乳制品',
  '鸡蛋',
  '水果',
  '蔬菜',
  '肉类',
  '海鲜',
  '巧克力',
  '坚果',
  '调味品',
  '饮品材料',
  '烘焙材料',
  '其他',
];

export type UnitType = 'g' | 'kg' | 'ml' | 'L' | '个' | '片' | '勺' | '茶匙' | '汤匙' | '杯';

export const UNIT_TYPES: UnitType[] = ['g', 'kg', 'ml', 'L', '个', '片', '勺', '茶匙', '汤匙', '杯'];

export type StorageMethod = '常温' | '冷藏' | '冷冻' | '避光干燥';

export type InspirationSource =
  | '小红书'
  | 'TikTok'
  | 'Instagram'
  | 'Pinterest'
  | 'YouTube'
  | '网页'
  | '原创';

export type InspirationContentType =
  | 'image'
  | 'text'
  | 'link'
  | 'video_link'
  | 'recipe'
  | 'screenshot'
  | 'voice_note';

export type InspirationStatus = 'want' | 'preparing' | 'cooking' | 'done';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type SkillDomain = 'baking' | 'beverage' | 'cooking' | 'dessert';

export type SkillStatus = 'unlearned' | 'practicing' | 'mastered';

export type OccasionTag =
  | 'none'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'christmas'
  | 'birthday'
  | 'anniversary'
  | 'special_menu';

export interface Inspiration {
  id: string;
  title: string;
  coverMediaId?: string;
  sourcePlatform: InspirationSource;
  sourceUrl?: string;
  contentType: InspirationContentType;
  textNotes: string;
  voiceMediaId?: string;
  extraMediaIds: string[];
  category: string;
  tags: string[];
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  status: InspirationStatus;
  isOfflineReady: boolean;
  linkedRecipeId?: string;
  createdAt: string;
  updatedAt: string;
  syncVersion: number;
  isDeleted?: boolean;
}

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: number;
  unit: UnitType;
  pantryCategory: PantryCategory;
  isOptional?: boolean;
}

export interface RecipeStep {
  id: string;
  stepOrder: number;
  instruction: string;
  stepMediaId?: string;
  timerSeconds?: number;
  timerLabel?: string;
  tempReminderC?: number;
}

export interface Recipe {
  id: string;
  title: string;
  coverMediaId?: string;
  category: string;
  flavorTags: string[];
  spiceLevel: 0 | 1 | 2 | 3;
  difficulty: DifficultyLevel;
  prepMinutes: number;
  cookMinutes: number;
  ovenTempC?: number;
  bakeMinutes?: number;
  sourceUrl?: string;
  personalNotes: string;
  plannedDate?: string;
  occasionTag: OccasionTag;
  parentRecipeId?: string;
  versionLabel: string;
  modificationSummary?: string;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  isOfflineReady: boolean;
  createdAt: string;
  updatedAt: string;
  syncVersion: number;
  isDeleted?: boolean;
}

export interface PantryItem {
  id: string;
  name: string;
  category: PantryCategory;
  quantity: number;
  unit: UnitType;
  purchaseDate: string;
  openedDate?: string;
  expiryDate?: string;
  storageMethod: StorageMethod;
  needsRestock: boolean;
  notes: string;
  updatedAt: string;
  syncVersion: number;
  isDeleted?: boolean;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  category: PantryCategory;
  amount: number;
  unit: UnitType;
  sourceType: 'pantry_restock' | 'recipe_shortage' | 'manual';
  sourceRefId?: string;
  sourceLabel?: string;
  checked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CookSession {
  id: string;
  recipeId: string;
  recipeTitleSnapshot: string;
  recipeVersionSnapshot: string;
  finishedPhotoIds: string[];
  cookedAt: string;
  actualMinutes: number;
  usedIngredientsSnapshot: RecipeIngredient[];
  tasteScore: number;
  appearanceScore: number;
  platingScore: number;
  difficultyScore: number;
  satisfactionScore: number;
  notes: string;
  issuesEncountered: string;
  nextImprovements: string;
  occasionTag: OccasionTag;
  createdAt: string;
  updatedAt: string;
}

export interface Skill {
  id: string;
  domain: SkillDomain;
  name: string;
  status: SkillStatus;
  learnedDate?: string;
  reflectionNotes: string;
  updatedAt: string;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  targetDescription: string;
  targetCount: number;
  weekStartDate: string;
  weekEndDate: string;
  completedSessionIds: string[];
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScreenTimeLog {
  id: string;
  date: string; // YYYY-MM-DD
  reducedMinutes: number;
  note: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  mimeType: string;
  blob: Blob;
  fileName: string;
  byteSize: number;
  kind: 'image' | 'audio' | 'video';
  createdAt: string;
}

export interface AppSettings {
  id: 'app_settings';
  userName: string;
  keepScreenAwakeInCooking: boolean;
  timerSoundEnabled: boolean;
  timerNotificationEnabled: boolean;
  starterPackLoaded: boolean;
  updatedAt: string;
}

export interface StorageBreakdown {
  totalBytes: number;
  imageBytes: number;
  audioBytes: number;
  videoBytes: number;
  mediaCount: number;
  orphanMediaCount: number;
  orphanBytes: number;
  recordCounts: {
    inspirations: number;
    recipes: number;
    pantryItems: number;
    shoppingListItems: number;
    cookSessions: number;
    skills: number;
    weeklyChallenges: number;
    screenTimeLogs: number;
  };
}
