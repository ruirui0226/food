import type {
  AppSettings,
  Inspiration,
  PantryItem,
  Recipe,
  Skill,
  SkillDomain,
} from '../types/models';
import {idbBulkPut, idbClearStore, idbGet, idbGetAll, idbPut, STORES} from './indexedDb';

const SKILL_DEFINITIONS: Array<{id: string; domain: SkillDomain; name: string}> = [
  // 烘焙 (5)
  {id: 'skill_baking_whip_cream', domain: 'baking', name: '打发奶油'},
  {id: 'skill_baking_dough', domain: 'baking', name: '制作面团'},
  {id: 'skill_baking_piping', domain: 'baking', name: '裱花'},
  {id: 'skill_baking_temp', domain: 'baking', name: '控温'},
  {id: 'skill_baking_bake', domain: 'baking', name: '烘焙'},
  // 饮品 (4)
  {id: 'skill_bev_milk_foam', domain: 'beverage', name: '奶泡'},
  {id: 'skill_bev_coffee', domain: 'beverage', name: '咖啡制作'},
  {id: 'skill_bev_latte_art', domain: 'beverage', name: '拉花'},
  {id: 'skill_bev_syrup', domain: 'beverage', name: '糖浆调制'},
  // 料理 (4)
  {id: 'skill_cook_knife', domain: 'cooking', name: '切配'},
  {id: 'skill_cook_stirfry', domain: 'cooking', name: '煎炒'},
  {id: 'skill_cook_seasoning', domain: 'cooking', name: '调味'},
  {id: 'skill_cook_plating', domain: 'cooking', name: '摆盘'},
  // 甜品 (4)
  {id: 'skill_des_mousse', domain: 'dessert', name: '慕斯'},
  {id: 'skill_des_pudding', domain: 'dessert', name: '布丁'},
  {id: 'skill_des_gelatin', domain: 'dessert', name: '吉利丁'},
  {id: 'skill_des_chocolate', domain: 'dessert', name: '巧克力调温'},
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app_settings',
  userName: '厨房主人',
  keepScreenAwakeInCooking: true,
  timerSoundEnabled: true,
  timerNotificationEnabled: false,
  starterPackLoaded: false,
  updatedAt: new Date().toISOString(),
};

export async function ensureInitialized(): Promise<AppSettings> {
  const existingSettings = await idbGet<AppSettings>(STORES.SETTINGS, 'app_settings');
  const settings = existingSettings ?? DEFAULT_SETTINGS;
  if (!existingSettings) {
    await idbPut(STORES.SETTINGS, settings);
  }

  const existingSkills = await idbGetAll<Skill>(STORES.SKILLS);
  if (existingSkills.length === 0) {
    const now = new Date().toISOString();
    const initialSkills: Skill[] = SKILL_DEFINITIONS.map((def) => ({
      id: def.id,
      domain: def.domain,
      name: def.name,
      status: 'unlearned',
      reflectionNotes: '',
      updatedAt: now,
    }));
    await idbBulkPut(STORES.SKILLS, initialSkills);
  }

  return settings;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function loadStarterSampleData(): Promise<void> {
  const now = new Date().toISOString();
  const samplePantry: PantryItem[] = [
    {
      id: 'sample_pantry_cream_cheese',
      name: '奶油奶酪',
      category: '乳制品',
      quantity: 250,
      unit: 'g',
      purchaseDate: addDaysIso(-4),
      openedDate: addDaysIso(-2),
      expiryDate: addDaysIso(2),
      storageMethod: '冷藏',
      needsRestock: false,
      notes: '适合制作巴斯克蛋糕（示例食材）',
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_pantry_heavy_cream',
      name: '动物淡奶油',
      category: '乳制品',
      quantity: 400,
      unit: 'ml',
      purchaseDate: addDaysIso(-3),
      expiryDate: addDaysIso(5),
      storageMethod: '冷藏',
      needsRestock: false,
      notes: '打发前先冷藏 12 小时以上',
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_pantry_eggs',
      name: '可生食鸡蛋',
      category: '鸡蛋',
      quantity: 8,
      unit: '个',
      purchaseDate: addDaysIso(-2),
      expiryDate: addDaysIso(12),
      storageMethod: '冷藏',
      needsRestock: false,
      notes: '常温回温后更容易乳化',
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_pantry_sugar',
      name: '细砂糖',
      category: '糖类',
      quantity: 500,
      unit: 'g',
      purchaseDate: addDaysIso(-20),
      expiryDate: addDaysIso(180),
      storageMethod: '避光干燥',
      needsRestock: false,
      notes: '',
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_pantry_cake_flour',
      name: '低筋面粉',
      category: '面粉和淀粉',
      quantity: 650,
      unit: 'g',
      purchaseDate: addDaysIso(-14),
      expiryDate: addDaysIso(90),
      storageMethod: '避光干燥',
      needsRestock: false,
      notes: '',
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_pantry_matcha',
      name: '宇治抹茶粉',
      category: '烘焙材料',
      quantity: 45,
      unit: 'g',
      purchaseDate: addDaysIso(-10),
      expiryDate: addDaysIso(120),
      storageMethod: '冷藏',
      needsRestock: false,
      notes: '密封避光保存防止氧化发黄',
      updatedAt: now,
      syncVersion: 1,
    },
  ];

  const sampleRecipes: Recipe[] = [
    {
      id: 'sample_recipe_basque',
      title: '可可海盐巴斯克芝士蛋糕',
      category: '烘焙甜品',
      flavorTags: ['绵密', '微咸', '奶香'],
      spiceLevel: 0,
      difficulty: 'easy',
      prepMinutes: 15,
      cookMinutes: 25,
      ovenTempC: 210,
      bakeMinutes: 25,
      personalNotes: '6寸模具，出炉时中心微晃最佳，冷藏一夜风味更醇厚。',
      plannedDate: addDaysIso(0),
      occasionTag: 'winter',
      versionLabel: '原版基础方',
      ingredients: [
        {id: 'ing_1', name: '奶油奶酪', amount: 250, unit: 'g', pantryCategory: '乳制品'},
        {id: 'ing_2', name: '细砂糖', amount: 65, unit: 'g', pantryCategory: '糖类'},
        {id: 'ing_3', name: '可生食鸡蛋', amount: 3, unit: '个', pantryCategory: '鸡蛋'},
        {id: 'ing_4', name: '动物淡奶油', amount: 150, unit: 'ml', pantryCategory: '乳制品'},
        {id: 'ing_5', name: '低筋面粉', amount: 12, unit: 'g', pantryCategory: '面粉和淀粉'},
      ],
      steps: [
        {
          id: 'step_1',
          stepOrder: 1,
          instruction: '烤箱提前预热至 210°C，将揉皱的油纸铺入 6 寸圆模中备用。',
          timerSeconds: 600,
          timerLabel: '烤箱预热',
          tempReminderC: 210,
        },
        {
          id: 'step_2',
          stepOrder: 2,
          instruction: '室温软化的奶油奶酪加入细砂糖，用刮刀按压拌匀至顺滑无颗粒。',
        },
        {
          id: 'step_3',
          stepOrder: 3,
          instruction: '分 3 次加入常温鸡蛋液，每次搅拌吸收后再加下一次，再倒入淡奶油并筛入低筋面粉拌匀。',
        },
        {
          id: 'step_4',
          stepOrder: 4,
          instruction: '面糊过筛倒入模具，轻震去气泡，入炉 210°C 烘烤 25 分钟至表面焦糖色。',
          timerSeconds: 1500,
          timerLabel: '巴斯克烘烤',
          tempReminderC: 210,
        },
      ],
      isOfflineReady: true,
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_recipe_matcha_latte',
      title: '手作绵密云朵抹茶拿铁',
      category: '咖啡饮品',
      flavorTags: ['微苦回甘', '丝滑'],
      spiceLevel: 0,
      difficulty: 'easy',
      prepMinutes: 8,
      cookMinutes: 5,
      personalNotes: '抹茶粉用 60°C 温水手刷起泡后挂壁倒入冰牛奶。',
      plannedDate: addDaysIso(1),
      occasionTag: 'none',
      versionLabel: '原版配方',
      ingredients: [
        {id: 'm_ing_1', name: '宇治抹茶粉', amount: 4, unit: 'g', pantryCategory: '烘焙材料'},
        {id: 'm_ing_2', name: '全脂牛奶', amount: 200, unit: 'ml', pantryCategory: '乳制品'},
        {id: 'm_ing_3', name: '细砂糖', amount: 8, unit: 'g', pantryCategory: '糖类', isOptional: true},
      ],
      steps: [
        {
          id: 'm_step_1',
          stepOrder: 1,
          instruction: '抹茶粉过筛入碗，加 40ml 60°C 温水用茶筅快速 Z 字刷出细密泡沫。',
          timerSeconds: 60,
          timerLabel: '茶筅手刷',
        },
        {
          id: 'm_step_2',
          stepOrder: 2,
          instruction: '杯中加冰块与牛奶，缓缓倒入刷好的抹茶液形成分层。',
        },
      ],
      isOfflineReady: true,
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    },
  ];

  const sampleInspirations: Inspiration[] = [
    {
      id: 'sample_insp_1',
      title: '焦糖海盐可颂华夫饼（Croffle）',
      sourcePlatform: '小红书',
      sourceUrl: 'https://www.xiaohongshu.com',
      contentType: 'link',
      textNotes: '冷冻可颂面团解冻 20 分钟后蘸粗糖，华夫饼机压 3 分钟外脆里软。',
      extraMediaIds: [],
      category: '早午餐',
      tags: ['脆皮', '周末早午餐'],
      difficulty: 'easy',
      estimatedMinutes: 25,
      status: 'want',
      isOfflineReady: false,
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    },
    {
      id: 'sample_insp_2',
      title: '可可海盐巴斯克芝士蛋糕',
      sourcePlatform: '原创',
      contentType: 'recipe',
      textNotes: '已经整理为离线完整食谱，随时可以对照冰箱里的奶油奶酪直接开烤。',
      extraMediaIds: [],
      category: '烘焙甜品',
      tags: ['巴斯克', '临期消耗'],
      difficulty: 'easy',
      estimatedMinutes: 40,
      status: 'preparing',
      isOfflineReady: true,
      linkedRecipeId: 'sample_recipe_basque',
      createdAt: now,
      updatedAt: now,
      syncVersion: 1,
    },
  ];

  await idbBulkPut(STORES.PANTRY_ITEMS, samplePantry);
  await idbBulkPut(STORES.RECIPES, sampleRecipes);
  await idbBulkPut(STORES.INSPIRATIONS, sampleInspirations);

  const settings = await ensureInitialized();
  await idbPut(STORES.SETTINGS, {
    ...settings,
    starterPackLoaded: true,
    updatedAt: now,
  });
}

export async function clearStarterSampleData(): Promise<void> {
  const pantry = await idbGetAll<PantryItem>(STORES.PANTRY_ITEMS);
  const recipes = await idbGetAll<Recipe>(STORES.RECIPES);
  const inspirations = await idbGetAll<Inspiration>(STORES.INSPIRATIONS);

  const nonSamplePantry = pantry.filter((p) => !p.id.startsWith('sample_'));
  const nonSampleRecipes = recipes.filter((r) => !r.id.startsWith('sample_'));
  const nonSampleInspirations = inspirations.filter((i) => !i.id.startsWith('sample_'));

  await idbClearStore(STORES.PANTRY_ITEMS);
  await idbClearStore(STORES.RECIPES);
  await idbClearStore(STORES.INSPIRATIONS);

  await idbBulkPut(STORES.PANTRY_ITEMS, nonSamplePantry);
  await idbBulkPut(STORES.RECIPES, nonSampleRecipes);
  await idbBulkPut(STORES.INSPIRATIONS, nonSampleInspirations);

  const settings = await ensureInitialized();
  await idbPut(STORES.SETTINGS, {
    ...settings,
    starterPackLoaded: false,
    updatedAt: new Date().toISOString(),
  });
}
