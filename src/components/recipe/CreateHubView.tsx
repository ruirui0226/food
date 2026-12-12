import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Calendar,
  ChefHat,
  Filter,
  FlaskConical,
  Plus,
  Search,
  Shuffle,
  Timer,
  X,
} from 'lucide-react';
import {
  inspirationsRepo,
  pantryRepo,
  recipesRepo,
  settingsRepo,
  shoppingListRepo,
} from '../../db/repositories';
import {useCookingTimers} from '../../hooks/useCookingTimers';
import {
  compareRecipeWithPantry,
  recommendRecipesFromPantry,
} from '../../services/unitConverter';
import type {
  AppSettings,
  DifficultyLevel,
  Inspiration,
  OccasionTag,
  PantryItem,
  Recipe,
} from '../../types/models';
import {CookingModeView} from '../cooking/CookingModeView';
import {CookingPrepView} from '../cooking/CookingPrepView';
import {TimerHubPanel} from '../cooking/TimerHubPanel';
import {MediaImage} from '../layout/MediaImage';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';
import {RecipeDetailView} from './RecipeDetailView';
import {
  RecipeLabEditorSheet,
  type RecipeEditorMode,
} from './RecipeLabEditorSheet';

interface CreateHubViewProps {
  refreshToken: number;
  initialRecipeId?: string | null;
  pendingInspirationToConvert?: Inspiration | null;
  onClearPendingHooks: () => void;
  onDataChanged: () => void;
}

export const CreateHubView: React.FC<CreateHubViewProps> = ({
  refreshToken,
  initialRecipeId,
  pendingInspirationToConvert,
  onClearPendingHooks,
  onDataChanged,
}) => {
  const {showToast} = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [cookingStage, setCookingStage] = useState<'detail' | 'prep' | 'cooking'>('detail');
  const [allowExternalLinksInFocus, setAllowExternalLinksInFocus] = useState(false);

  // 独立厨房计时器抽屉与偏好
  const [timerHubOpen, setTimerHubOpen] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    settingsRepo.get().then(setAppSettings).catch(() => {});
  }, [refreshToken]);

  const {
    timers: hubTimers,
    addTimer: hubAddTimer,
    toggleTimer: hubToggleTimer,
    resetTimer: hubResetTimer,
    addExtraMinute: hubAddExtraMinute,
    removeTimer: hubRemoveTimer,
    dismissFinished: hubDismissFinished,
  } = useCookingTimers(
    appSettings?.timerSoundEnabled ?? true,
    appSettings?.timerNotificationEnabled ?? false,
  );

  const activeHubTimerCount = useMemo(
    () => hubTimers.filter((t) => t.isRunning || t.isFinished).length,
    [hubTimers],
  );

  // 今天做什么筛选条件
  const [searchQuery, setSearchQuery] = useState('');
  const [maxMinutes, setMaxMinutes] = useState<number | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | DifficultyLevel>('all');
  const [occasionFilter, setOccasionFilter] = useState<'all' | OccasionTag>('all');
  const [onlyStocked, setOnlyStocked] = useState(false);

  // 编辑器状态
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<RecipeEditorMode>('create');
  const [editorBaseRecipe, setEditorBaseRecipe] = useState<Recipe | null>(null);
  const [editorFromInsp, setEditorFromInsp] = useState<Inspiration | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rec, pan] = await Promise.all([recipesRepo.list(), pantryRepo.list()]);
      setRecipes(rec);
      setPantryItems(pan);

      if (initialRecipeId) {
        const found = rec.find((r) => r.id === initialRecipeId);
        if (found) {
          setSelectedRecipe(found);
          setCookingStage('detail');
        }
        onClearPendingHooks();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载食谱库失败。');
    } finally {
      setLoading(false);
    }
  }, [initialRecipeId, onClearPendingHooks]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  useEffect(() => {
    if (pendingInspirationToConvert) {
      setEditorMode('create');
      setEditorBaseRecipe(null);
      setEditorFromInsp(pendingInspirationToConvert);
      setEditorOpen(true);
      onClearPendingHooks();
    }
  }, [pendingInspirationToConvert, onClearPendingHooks]);

  const rankedList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recommendRecipesFromPantry(recipes, pantryItems).filter((comp) => {
      const r = comp.recipe;
      const totalMins = r.prepMinutes + r.cookMinutes;
      if (maxMinutes !== 'all' && totalMins > maxMinutes) return false;
      if (difficultyFilter !== 'all' && r.difficulty !== difficultyFilter) return false;
      if (occasionFilter !== 'all' && r.occasionTag !== occasionFilter) return false;
      if (onlyStocked && !comp.hasAllIngredients) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.flavorTags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [recipes, pantryItems, maxMinutes, difficultyFilter, occasionFilter, onlyStocked, searchQuery]);

  const handleRandomPick = () => {
    if (rankedList.length === 0) {
      showToast('当前筛选条件下没有食谱可抽选，试试放宽筛选吧。', 'info');
      return;
    }
    const picked = rankedList[Math.floor(Math.random() * rankedList.length)];
    setSelectedRecipe(picked.recipe);
    setCookingStage('detail');
    showToast(`今天抽中：「${picked.recipe.title}」`);
  };

  const handleSaveRecipe = async (recipe: Recipe, linkedInspirationId?: string) => {
    await recipesRepo.save(recipe);
    if (linkedInspirationId) {
      const allInsp = await inspirationsRepo.list();
      const targetInsp = allInsp.find((i) => i.id === linkedInspirationId);
      if (targetInsp) {
        await inspirationsRepo.save({
          ...targetInsp,
          linkedRecipeId: recipe.id,
          status: 'preparing',
          updatedAt: new Date().toISOString(),
          syncVersion: targetInsp.syncVersion + 1,
        });
      }
    }
    await loadData();
    setSelectedRecipe(recipe);
    onDataChanged();
    showToast(`已保存食谱「${recipe.title} · ${recipe.versionLabel}」。`);
  };

  const handleDeleteRecipe = async (id: string) => {
    await recipesRepo.remove(id);
    setSelectedRecipe(null);
    await loadData();
    onDataChanged();
    showToast('已删除该食谱。', 'info');
  };

  const handleUpdatePlannedDate = async (recipe: Recipe, plannedDate: string) => {
    const updated: Recipe = {
      ...recipe,
      plannedDate: plannedDate || undefined,
      updatedAt: new Date().toISOString(),
      syncVersion: recipe.syncVersion + 1,
    };
    await recipesRepo.save(updated);
    setSelectedRecipe(updated);
    setRecipes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    onDataChanged();
    showToast(plannedDate ? `已设定制作日期：${plannedDate}` : '已取消制作排期', 'info');
  };

  const handleAddMissingToShopping = async (
    comp: ReturnType<typeof compareRecipeWithPantry>,
  ) => {
    const existing = await shoppingListRepo.list();
    const existingNames = new Set(existing.map((s) => s.name.trim().toLowerCase()));
    const now = new Date().toISOString();
    let added = 0;

    for (const m of comp.missingItems) {
      if (existingNames.has(m.ingredient.name.trim().toLowerCase())) continue;
      await shoppingListRepo.save({
        id: `shop_rec_${comp.recipe.id}_${m.ingredient.id}_${Date.now()}`,
        name: m.ingredient.name,
        category: m.ingredient.pantryCategory,
        amount: m.missingAmount,
        unit: m.missingUnit,
        sourceType: 'recipe_shortage',
        sourceRefId: comp.recipe.id,
        sourceLabel: `缺料 · ${comp.recipe.title}`,
        checked: false,
        createdAt: now,
        updatedAt: now,
      });
      added += 1;
    }

    onDataChanged();
    showToast(
      added > 0 ? `已将 ${added} 项缺料加入购物清单。` : '所缺材料已经在购物清单中。',
      added > 0 ? 'success' : 'info',
    );
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-48 animate-pulse rounded-xl bg-[#EFE8DC]" />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={loadData} />;
  }

  const handleLaunchCookingMode = async (
    recipe: Recipe,
    allowLinks: boolean,
  ) => {
    setAllowExternalLinksInFocus(allowLinks);
    setCookingStage('cooking');
    try {
      const allInsp = await inspirationsRepo.list();
      const now = new Date().toISOString();
      for (const insp of allInsp) {
        if (
          (insp.linkedRecipeId === recipe.id ||
            (recipe.parentRecipeId && insp.linkedRecipeId === recipe.parentRecipeId)) &&
          (insp.status === 'want' || insp.status === 'preparing')
        ) {
          await inspirationsRepo.save({
            ...insp,
            status: 'cooking',
            updatedAt: now,
            syncVersion: insp.syncVersion + 1,
          });
        }
      }
    } catch {
      // Non-critical status sync
    }
  };

  if (selectedRecipe) {
    if (cookingStage === 'cooking') {
      return (
        <CookingModeView
          recipe={selectedRecipe}
          pantryItems={pantryItems}
          allowExternalLinks={allowExternalLinksInFocus}
          onExit={() => setCookingStage('detail')}
          onSessionCompleted={async () => {
            setCookingStage('detail');
            await loadData();
            onDataChanged();
          }}
        />
      );
    }

    if (cookingStage === 'prep') {
      return (
        <CookingPrepView
          recipe={selectedRecipe}
          pantryItems={pantryItems}
          onBack={() => setCookingStage('detail')}
          onAddMissingToShopping={handleAddMissingToShopping}
          onLaunchCookingMode={(allowLinks) => {
            void handleLaunchCookingMode(selectedRecipe, allowLinks);
          }}
        />
      );
    }

    return (
      <>
        <RecipeDetailView
          recipe={selectedRecipe}
          allRecipes={recipes}
          pantryItems={pantryItems}
          onBack={() => {
            setCookingStage('detail');
            setSelectedRecipe(null);
          }}
          onSelectVersion={(ver) => {
            setCookingStage('detail');
            setSelectedRecipe(ver);
          }}
          onEdit={(rec) => {
            setEditorMode('edit');
            setEditorBaseRecipe(rec);
            setEditorFromInsp(null);
            setEditorOpen(true);
          }}
          onDeriveVersion={(rec) => {
            setEditorMode('derive');
            setEditorBaseRecipe(rec);
            setEditorFromInsp(null);
            setEditorOpen(true);
          }}
          onDelete={handleDeleteRecipe}
          onUpdatePlannedDate={handleUpdatePlannedDate}
          onAddMissingToShopping={handleAddMissingToShopping}
          onStartPrepOrCooking={() => setCookingStage('prep')}
        />
        <RecipeLabEditorSheet
          open={editorOpen}
          mode={editorMode}
          baseRecipe={editorBaseRecipe}
          fromInspiration={editorFromInsp}
          onClose={() => setEditorOpen(false)}
          onSave={handleSaveRecipe}
        />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            私人食谱库 & 今天做什么
          </h1>
          <div className="mt-1 text-xs text-[#897B6D]">
            共 <strong className="font-mono-num text-[#46382F]">{recipes.length}</strong> 份配方（含配方实验室版本），结合冰箱库存实时排序。
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTimerHubOpen(true)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              activeHubTimerCount > 0
                ? 'border-[#C47861]/50 bg-[#C47861]/12 text-[#46382F]'
                : 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F] hover:bg-[#EFE8DC]'
            }`}
          >
            <Timer className="h-4 w-4 text-[#80654F]" />
            <span>
              计时器{activeHubTimerCount > 0 ? ` (${activeHubTimerCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={handleRandomPick}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC] whitespace-nowrap"
          >
            <Shuffle className="h-4 w-4 text-[#80654F]" />
            <span>随机抽一道</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditorMode('create');
              setEditorBaseRecipe(null);
              setEditorFromInsp(null);
              setEditorOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>新建食谱</span>
          </button>
        </div>
      </div>

      {/* 今天做什么 · 决策筛选条 */}
      <div className="paper-card space-y-3 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#80654F]">
          <Filter className="h-3.5 w-3.5" />
          <span>按可用时间、库存与季节快速决定今天做什么</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#897B6D]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜菜名、风味..."
              className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/70 pl-9 pr-3 text-xs text-[#46382F]"
            />
          </div>

          <select
            value={String(maxMinutes)}
            onChange={(e) =>
              setMaxMinutes(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            aria-label="可用时间筛选"
            className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] md:col-span-2"
          >
            <option value="all">耗时不限</option>
            <option value="15">15 分钟内</option>
            <option value="30">30 分钟内</option>
            <option value="60">60 分钟内</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | DifficultyLevel)}
            aria-label="难度筛选"
            className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] md:col-span-2"
          >
            <option value="all">全部难度</option>
            <option value="easy">简单上手</option>
            <option value="medium">中等</option>
            <option value="hard">进阶挑战</option>
          </select>

          <select
            value={occasionFilter}
            onChange={(e) => setOccasionFilter(e.target.value as 'all' | OccasionTag)}
            aria-label="季节与特殊日子筛选"
            className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] md:col-span-2"
          >
            <option value="all">全部时令节日</option>
            <option value="spring">春季时令</option>
            <option value="summer">夏季清凉</option>
            <option value="autumn">秋季丰收</option>
            <option value="winter">冬季暖食</option>
            <option value="christmas">圣诞节</option>
            <option value="birthday">生日</option>
            <option value="anniversary">纪念日</option>
            <option value="special_menu">特殊菜单</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyStocked((v) => !v)}
            className={`min-h-[42px] rounded-xl border px-3 text-xs font-medium transition-colors md:col-span-2 ${
              onlyStocked
                ? 'border-[#A8B09A] bg-[#A8B09A]/25 text-[#46382F]'
                : 'border-[#E8DED0] bg-[#F7F2E9] text-[#897B6D]'
            }`}
          >
            仅看材料齐备
          </button>
        </div>
      </div>

      {/* 食谱列表 */}
      {rankedList.length === 0 ? (
        <EmptyState
          icon={<ChefHat className="h-7 w-7" strokeWidth={1.6} />}
          title={recipes.length === 0 ? '还没有私人食谱' : '当前条件没有匹配食谱'}
          description={
            recipes.length === 0
              ? '可以从灵感收藏一键整理转化，或点击右上角新建属于你的第一道食谱。'
              : '试试取消「仅看材料齐备」或放宽时间筛选。'
          }
          actionLabel={recipes.length === 0 ? '编写第一道食谱' : '重置全部筛选'}
          onAction={() => {
            if (recipes.length === 0) {
              setEditorMode('create');
              setEditorBaseRecipe(null);
              setEditorFromInsp(null);
              setEditorOpen(true);
            } else {
              setSearchQuery('');
              setMaxMinutes('all');
              setDifficultyFilter('all');
              setOccasionFilter('all');
              setOnlyStocked(false);
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rankedList.map((comp) => {
            const r = comp.recipe;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setCookingStage('detail');
                  setSelectedRecipe(r);
                }}
                className="paper-card flex flex-col overflow-hidden p-4 text-left transition-colors hover:bg-[#FFFDF8]/90"
              >
                <MediaImage
                  mediaId={r.coverMediaId}
                  alt={r.title}
                  aspectClassName="aspect-[4/3]"
                  fallbackTitle={r.title}
                />

                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#897B6D]">
                  <span className="truncate">
                    {r.category} · <span className="font-mono-num">{r.prepMinutes + r.cookMinutes}分</span>
                  </span>
                  <span
                    className={`shrink-0 font-semibold ${
                      comp.hasAllIngredients ? 'text-[#6F7C5E]' : 'text-[#C47861]'
                    }`}
                  >
                    {comp.hasAllIngredients ? '材料齐备' : `缺 ${comp.missingItems.length} 项`}
                  </span>
                </div>

                <h3 className="mt-1.5 line-clamp-2 font-serif-display text-lg font-semibold text-[#46382F]">
                  {r.title}
                </h3>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#897B6D]">
                  <span className="inline-flex items-center gap-1 text-[#80654F]">
                    <FlaskConical className="h-3.5 w-3.5" />
                    {r.versionLabel}
                  </span>
                  {r.plannedDate && (
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Calendar className="h-3.5 w-3.5" />
                      {r.plannedDate}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <RecipeLabEditorSheet
        open={editorOpen}
        mode={editorMode}
        baseRecipe={editorBaseRecipe}
        fromInspiration={editorFromInsp}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveRecipe}
      />

      {timerHubOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 md:items-center md:p-4">
          <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
            <div className="mb-3 flex items-center justify-between border-b border-[#E8DED0] pb-3">
              <div>
                <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                  独立厨房计时器中心
                </h2>
                <p className="text-xs text-[#897B6D]">
                  不开启食谱也可同时运行多个发酵、醒面或烤箱倒计时。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTimerHubOpen(false)}
                aria-label="关闭计时器"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <TimerHubPanel
              timers={hubTimers}
              onAddTimer={hubAddTimer}
              onToggleTimer={hubToggleTimer}
              onResetTimer={hubResetTimer}
              onAddMinute={hubAddExtraMinute}
              onRemoveTimer={hubRemoveTimer}
              onDismissFinished={hubDismissFinished}
            />
          </div>
        </div>
      )}
    </div>
  );
};
