import React, {useCallback, useEffect, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  ChefHat,
  Clock,
  Flame,
  Lightbulb,
  Plus,
  Shuffle,
  Sparkles,
  Target,
  UtensilsCrossed,
} from 'lucide-react';
import {
  challengesRepo,
  cookSessionsRepo,
  inspirationsRepo,
  pantryRepo,
  recipesRepo,
  screenTimeRepo,
  settingsRepo,
  skillsRepo,
} from '../../db/repositories';
import {loadStarterSampleData} from '../../db/seedData';
import {
  getDaysUntilExpiry,
  recommendRecipesFromPantry,
} from '../../services/unitConverter';
import type {
  AppSettings,
  CookSession,
  Inspiration,
  MainTab,
  PantryItem,
  Recipe,
  ScreenTimeLog,
  Skill,
  SubView,
  WeeklyChallenge,
} from '../../types/models';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';

interface HomeViewProps {
  refreshToken: number;
  onNavigateTab: (tab: MainTab) => void;
  onNavigateSubView: (view: SubView) => void;
  onOpenRecipe?: (recipeId: string) => void;
  onDataChanged: () => void;
}

function getGreetingByHour(): {greeting: string; subtitle: string} {
  const hour = new Date().getHours();
  if (hour < 11) {
    return {greeting: '早安', subtitle: '清晨适合一杯手冲或刚出炉的温暖香气。'};
  }
  if (hour < 14) {
    return {greeting: '午安', subtitle: '留一点时间给真实食材，慢慢做一餐好饭。'};
  }
  if (hour < 18) {
    return {greeting: '下午好', subtitle: '放下屏幕，来厨房揉面、煮茶或试一道甜品吧。'};
  }
  return {greeting: '晚上好', subtitle: '今天也要用亲手制作的温度，好好收尾这一天。'};
}

function getSeasonLabel(): string {
  const m = new Date().getMonth() + 1;
  if (m >= 3 && m <= 5) return '春味时令';
  if (m >= 6 && m <= 8) return '夏日清欢';
  if (m >= 9 && m <= 11) return '秋实丰收';
  return '冬日暖炉';
}

function isWithinCurrentWeek(isoDate: string): boolean {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return false;
  const now = new Date();
  const day = now.getDay() || 7;
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  startOfWeek.setDate(now.getDate() - (day - 1));
  return target >= startOfWeek;
}

export const HomeView: React.FC<HomeViewProps> = ({
  refreshToken,
  onNavigateTab,
  onNavigateSubView,
  onOpenRecipe,
  onDataChanged,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [inspirations, setInspirations] = useState<Inspiration[]>([]);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [sessions, setSessions] = useState<CookSession[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [challenges, setChallenges] = useState<WeeklyChallenge[]>([]);
  const [screenLogs, setScreenLogs] = useState<ScreenTimeLog[]>([]);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, rec, insp, pan, ses, skl, chg, stl] = await Promise.all([
        settingsRepo.get(),
        recipesRepo.list(),
        inspirationsRepo.list(),
        pantryRepo.list(),
        cookSessionsRepo.list(),
        skillsRepo.list(),
        challengesRepo.list(),
        screenTimeRepo.list(),
      ]);
      setSettings(s);
      setRecipes(rec);
      setInspirations(insp);
      setPantry(pan);
      setSessions(ses);
      setSkills(skl);
      setChallenges(chg);
      setScreenLogs(stl);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取首页手账数据失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, refreshToken]);

  const handleQuickLoadSample = async () => {
    try {
      await loadStarterSampleData();
      await loadDashboard();
      onDataChanged();
      showToast('已载入新手厨房示例，你可以随时在设置中清空。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '载入失败', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-[#EFE8DC]" />
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={loadDashboard} />;
  }

  const {greeting, subtitle} = getGreetingByHour();
  const seasonLabel = getSeasonLabel();
  const weeklyCompletedCount = sessions.filter((s) => isWithinCurrentWeek(s.cookedAt)).length;
  const totalReducedMinutes = screenLogs.reduce((sum, l) => sum + l.reducedMinutes, 0);
  const masteredSkills = skills.filter((s) => s.status === 'mastered');
  const plannedRecipes = recipes.filter((r) => Boolean(r.plannedDate));

  const expiringSoonCount = pantry.filter((item) => {
    const diffDays = getDaysUntilExpiry(item.expiryDate);
    return diffDays !== null && diffDays <= 3;
  }).length;

  const rankedRecommendations = recommendRecipesFromPantry(recipes, pantry);
  const currentRecommendation =
    rankedRecommendations.length > 0
      ? rankedRecommendations[featuredIndex % rankedRecommendations.length]
      : null;
  const currentFeatured = currentRecommendation?.recipe ?? null;

  const activeChallenge = challenges[0] ?? null;

  return (
    <div className="space-y-6">
      {/* 顶部问候 + 单手快捷按钮 */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-[#897B6D]">
            {new Date().toLocaleDateString('zh-CN', {
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}{' '}
            · {seasonLabel}
          </div>
          <h1 className="mt-1 font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            {greeting}，{settings?.userName ?? '厨房主人'}
          </h1>
          <p className="mt-1 text-sm text-[#897B6D]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('inspiration')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC] whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-[#80654F]" />
            <span>快速记灵感</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('create')}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
          >
            <Flame className="h-4 w-4" />
            <span>去制作</span>
          </button>
        </div>
      </div>

      {/* 双栏主体：手机单列，平板/桌面双栏工作台 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 左栏（7列）：今天做什么 + 本周真实生活统计 */}
        <div className="space-y-5 lg:col-span-7">
          {currentFeatured ? (
            <section className="paper-card overflow-hidden p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#897B6D]">今天做什么 · 私人推荐</span>
                {recipes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setFeaturedIndex((idx) => idx + 1)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#80654F] hover:bg-[#EFE8DC]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>换一道</span>
                  </button>
                )}
              </div>

              <h2 className="mt-2 font-serif-display text-xl font-semibold text-[#46382F] md:text-2xl">
                {currentFeatured.title}
              </h2>

              <div className="mt-2 text-xs text-[#897B6D]">
                <span>{currentFeatured.category}</span>
                <span className="mx-1.5">·</span>
                <span className="font-mono-num">
                  预计 {currentFeatured.prepMinutes + currentFeatured.cookMinutes} 分钟
                </span>
                {currentFeatured.ovenTempC && (
                  <>
                    <span className="mx-1.5">·</span>
                    <span className="font-mono-num">{currentFeatured.ovenTempC}°C</span>
                  </>
                )}
                <span className="mx-1.5">·</span>
                <span>{currentFeatured.versionLabel}</span>
              </div>

              {currentFeatured.personalNotes && (
                <p className="mt-3 rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/75 px-3.5 py-2.5 text-sm leading-relaxed text-[#46382F]">
                  {currentFeatured.personalNotes}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8DED0] pt-4">
                <div className="text-xs text-[#897B6D]">
                  共需 <span className="font-mono-num font-semibold text-[#46382F]">{currentFeatured.ingredients.length}</span> 种材料 ·{' '}
                  {currentRecommendation?.hasAllIngredients ? (
                    <span className="font-medium text-[#6F7C5E]">库存齐备</span>
                  ) : (
                    <span className="font-medium text-[#C47861]">
                      缺 {currentRecommendation?.missingItems.length ?? 0} 项材料
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenRecipe ? onOpenRecipe(currentFeatured.id) : onNavigateTab('create')
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-5 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
                >
                  <ChefHat className="h-4 w-4" />
                  <span>查看食谱详情</span>
                </button>
              </div>
            </section>
          ) : (
            <EmptyState
              icon={<ChefHat className="h-7 w-7" strokeWidth={1.6} />}
              title="你的私人食谱库还是空的"
              description="先记下第一道想亲手尝试的美食，或导入一份新手厨房示例（含 6 种常用食材与 2 道甜品饮品配方），马上开始体验。"
              actionLabel="导入新手示例厨房"
              onAction={handleQuickLoadSample}
              secondaryLabel="去设置与备份中心"
              onSecondaryAction={() => onNavigateSubView('settings')}
            />
          )}

          {/* 真实数据统计卡（绝不使用虚假统计） */}
          <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigateTab('journal')}
              className="paper-card p-4 text-left transition-colors hover:bg-[#EFE8DC]/50"
            >
              <div className="text-xs text-[#897B6D]">本周亲手完成</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl font-semibold text-[#46382F]">
                  {weeklyCompletedCount}
                </span>
                <span className="text-xs text-[#897B6D]">道作品</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSubView('achievements')}
              className="paper-card p-4 text-left transition-colors hover:bg-[#EFE8DC]/50"
            >
              <div className="text-xs text-[#897B6D]">手动记录少刷手机</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl font-semibold text-[#46382F]">
                  {(totalReducedMinutes / 60).toFixed(1)}
                </span>
                <span className="text-xs text-[#897B6D]">小时</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('pantry')}
              className="paper-card col-span-2 p-4 text-left transition-colors hover:bg-[#EFE8DC]/50 sm:col-span-1"
            >
              <div className="text-xs text-[#897B6D]">厨房在库食材</div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono-num text-2xl font-semibold text-[#46382F]">
                    {pantry.length}
                  </span>
                  <span className="text-xs text-[#897B6D]">种</span>
                </div>
                {expiringSoonCount > 0 && (
                  <span className="text-xs font-medium text-[#C47861]">
                    {expiringSoonCount} 项临期
                  </span>
                )}
              </div>
            </button>
          </section>
        </div>

        {/* 右栏（5列）：近期制作计划 · 最近灵感 · 挑战与技能 */}
        <div className="space-y-5 lg:col-span-5">
          {/* 近期计划制作 */}
          <section className="paper-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-base font-semibold text-[#46382F]">
                近期制作计划
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('create')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#80654F] hover:underline"
              >
                <span>查看全部</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {plannedRecipes.length > 0 ? (
              <div className="mt-3 divide-y divide-[#E8DED0]">
                {plannedRecipes.slice(0, 3).map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() =>
                      onOpenRecipe ? onOpenRecipe(recipe.id) : onNavigateTab('create')
                    }
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left hover:opacity-85"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#46382F]">
                        {recipe.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#897B6D]">
                        <span className="font-mono-num">{recipe.plannedDate}</span>
                        <span className="mx-1.5">·</span>
                        <span>{recipe.category}</span>
                      </div>
                    </div>
                    <Clock className="h-4 w-4 shrink-0 text-[#897B6D]" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[#897B6D]">
                暂无排期制作的食谱，选一道心仪食谱设定制作日期吧。
              </p>
            )}
          </section>

          {/* 最近收藏灵感 */}
          <section className="paper-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif-display text-base font-semibold text-[#46382F]">
                最近收藏的灵感
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('inspiration')}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#80654F] hover:underline"
              >
                <span>全部 ({inspirations.length})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {inspirations.length > 0 ? (
              <div className="mt-3 divide-y divide-[#E8DED0]">
                {inspirations.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateTab('inspiration')}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left hover:opacity-85"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#46382F]">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#897B6D]">
                        {item.sourcePlatform} · {item.isOfflineReady ? '可离线查看' : '外链保存'}
                      </div>
                    </div>
                    <Lightbulb className="h-4 w-4 shrink-0 text-[#80654F]" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[#897B6D]">
                刷到喜欢的美食视频或图文时，随时存到这里，别让灵感划走。
              </p>
            )}
          </section>

          {/* 每周挑战 & 技能摘要 */}
          <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <button
              type="button"
              onClick={() => onNavigateSubView('challenges')}
              className="paper-card flex items-center justify-between gap-3 p-4 text-left hover:bg-[#EFE8DC]/50"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#897B6D]">
                  <Target className="h-3.5 w-3.5 text-[#80654F]" />
                  <span>每周美食挑战</span>
                </div>
                <div className="mt-1 truncate text-sm font-medium text-[#46382F]">
                  {activeChallenge ? activeChallenge.title : '尚未设定本周挑战'}
                </div>
              </div>
              <span className="font-mono-num shrink-0 text-xs font-semibold text-[#80654F]">
                {activeChallenge
                  ? `${activeChallenge.completedSessionIds.length}/${activeChallenge.targetCount}`
                  : '去设定'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateSubView('skills')}
              className="paper-card flex items-center justify-between gap-3 p-4 text-left hover:bg-[#EFE8DC]/50"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#897B6D]">
                  <Sparkles className="h-3.5 w-3.5 text-[#80654F]" />
                  <span>我的厨房技能树</span>
                </div>
                <div className="mt-1 truncate text-sm font-medium text-[#46382F]">
                  {masteredSkills.length > 0
                    ? `最近掌握：${masteredSkills[0].name}`
                    : '由你手动点亮每一项掌握技能'}
                </div>
              </div>
              <span className="font-mono-num shrink-0 text-xs font-semibold text-[#6F7C5E]">
                {masteredSkills.length}/{skills.length}
              </span>
            </button>
          </section>
        </div>
      </div>

      {/* 手机端快速入口条（单手补充，方便到达每周挑战与存储设置） */}
      <div className="grid grid-cols-3 gap-2.5 md:hidden">
        <button
          type="button"
          onClick={() => onNavigateSubView('challenges')}
          className="paper-card flex min-h-[48px] items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium text-[#46382F]"
        >
          <Target className="h-4 w-4 text-[#80654F]" />
          <span>每周挑战</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateSubView('achievements')}
          className="paper-card flex min-h-[48px] items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium text-[#46382F]"
        >
          <BookOpen className="h-4 w-4 text-[#80654F]" />
          <span>生活成就</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateSubView('settings')}
          className="paper-card flex min-h-[48px] items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium text-[#46382F]"
        >
          <UtensilsCrossed className="h-4 w-4 text-[#80654F]" />
          <span>备份管理</span>
        </button>
      </div>
    </div>
  );
};
