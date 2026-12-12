import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChefHat,
  GitCompare,
  Plus,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import {cookSessionsRepo, recipesRepo} from '../../db/repositories';
import type {CookSession, OccasionTag, Recipe} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';
import {JournalSessionSheet} from './JournalSessionSheet';

interface JournalViewProps {
  refreshToken: number;
  onDataChanged: () => void;
  onOpenRecipe: (recipeId: string) => void;
  onNavigateToCreate: () => void;
}

type JournalSubTab = 'timeline' | 'compare' | 'collections';

const OCCASION_LABELS: Record<OccasionTag, string> = {
  none: '日常手记',
  spring: '春季时令',
  summer: '夏日清凉',
  autumn: '秋实丰收',
  winter: '冬季暖食',
  christmas: '圣诞节',
  birthday: '生日菜单',
  anniversary: '纪念日',
  special_menu: '特殊菜单',
};

const COLLECTION_TAGS: OccasionTag[] = [
  'spring',
  'summer',
  'autumn',
  'winter',
  'christmas',
  'birthday',
  'anniversary',
  'special_menu',
];

function formatDelta(first: number, latest: number): {text: string; tone: string} {
  const diff = Number((latest - first).toFixed(1));
  if (diff > 0) return {text: `+${diff}`, tone: 'text-[#6F7C5E]'};
  if (diff < 0) return {text: `${diff}`, tone: 'text-[#C47861]'};
  return {text: '持平', tone: 'text-[#897B6D]'};
}

export const JournalView: React.FC<JournalViewProps> = ({
  refreshToken,
  onDataChanged,
  onOpenRecipe,
  onNavigateToCreate,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<CookSession[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  const [subTab, setSubTab] = useState<JournalSubTab>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [occasionFilter, setOccasionFilter] = useState<'all' | OccasionTag>('all');
  const [selectedCompareKey, setSelectedCompareKey] = useState<string>('');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<CookSession | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ses, rec] = await Promise.all([cookSessionsRepo.list(), recipesRepo.list()]);
      setSessions(ses);
      setRecipes(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载美食日记失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (occasionFilter !== 'all' && s.occasionTag !== occasionFilter) return false;
      if (!q) return true;
      return (
        s.recipeTitleSnapshot.toLowerCase().includes(q) ||
        s.recipeVersionSnapshot.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q) ||
        s.nextImprovements.toLowerCase().includes(q)
      );
    });
  }, [sessions, searchQuery, occasionFilter]);

  // 统计同一道菜的「首次 vs 最近」对比候选组（按 rootRecipeId 或标题归组）
  const comparisonGroups = useMemo(() => {
    const recipeRootById = new Map<string, string>();
    for (const r of recipes) {
      recipeRootById.set(r.id, r.parentRecipeId || r.id);
    }

    const groups = new Map<
      string,
      {key: string; title: string; attempts: CookSession[]}
    >();

    for (const s of sessions) {
      const rootKey = recipeRootById.get(s.recipeId) || `title:${s.recipeTitleSnapshot.trim()}`;
      const existing = groups.get(rootKey);
      if (existing) {
        existing.attempts.push(s);
      } else {
        groups.set(rootKey, {
          key: rootKey,
          title: s.recipeTitleSnapshot,
          attempts: [s],
        });
      }
    }

    return Array.from(groups.values())
      .filter((g) => g.attempts.length >= 2)
      .map((g) => {
        const sortedAsc = [...g.attempts].sort((a, b) => a.cookedAt.localeCompare(b.cookedAt));
        return {
          key: g.key,
          title: sortedAsc[sortedAsc.length - 1].recipeTitleSnapshot,
          count: sortedAsc.length,
          first: sortedAsc[0],
          latest: sortedAsc[sortedAsc.length - 1],
        };
      });
  }, [sessions, recipes]);

  useEffect(() => {
    if (comparisonGroups.length > 0 && !comparisonGroups.some((g) => g.key === selectedCompareKey)) {
      setSelectedCompareKey(comparisonGroups[0].key);
    }
  }, [comparisonGroups, selectedCompareKey]);

  const activeComparison = useMemo(
    () => comparisonGroups.find((g) => g.key === selectedCompareKey) ?? comparisonGroups[0] ?? null,
    [comparisonGroups, selectedCompareKey],
  );

  // 季节与特殊日子合集
  const seasonalCollections = useMemo(() => {
    return COLLECTION_TAGS.map((tag) => {
      const tagSessions = sessions.filter((s) => s.occasionTag === tag);
      const tagRecipes = recipes.filter((r) => r.occasionTag === tag);
      return {
        tag,
        label: OCCASION_LABELS[tag],
        sessions: tagSessions,
        recipes: tagRecipes,
        totalCount: tagSessions.length + tagRecipes.length,
      };
    });
  }, [sessions, recipes]);

  const handleSaveSession = async (session: CookSession) => {
    await cookSessionsRepo.save(session);
    await loadData();
    onDataChanged();
    showToast(`已保存「${session.recipeTitleSnapshot}」的成品日记。`);
  };

  const handleDeleteSession = async (id: string) => {
    await cookSessionsRepo.remove(id);
    await loadData();
    onDataChanged();
    showToast('已删除该条制作记录。', 'info');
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

  const avgSatisfaction =
    sessions.length > 0
      ? (sessions.reduce((acc, s) => acc + s.satisfactionScore, 0) / sessions.length).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-5">
      {/* 顶部标题与补记按钮 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            美食日记 Journal
          </h1>
          <div className="mt-1 text-xs text-[#897B6D]">
            已记录 <strong className="font-mono-num text-[#46382F]">{sessions.length}</strong> 次亲手制作
            {sessions.length > 0 && (
              <>
                <span className="mx-1.5">·</span>
                <span>
                  平均满足感 <strong className="font-mono-num text-[#46382F]">{avgSatisfaction}/5</strong>
                </span>
              </>
            )}
            {comparisonGroups.length > 0 && (
              <>
                <span className="mx-1.5">·</span>
                <span>
                  <strong className="font-mono-num text-[#6F7C5E]">{comparisonGroups.length}</strong> 道菜可做首次对比
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingSession(null);
            setSheetOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>记录一次成品</span>
        </button>
      </div>

      {/* 三大视角切换条 */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#E8DED0] bg-[#EFE8DC] p-1 sm:max-w-lg">
        <button
          type="button"
          onClick={() => setSubTab('timeline')}
          className={`min-h-[42px] rounded-xl px-2 text-xs font-medium transition-colors sm:text-sm ${
            subTab === 'timeline' ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs' : 'text-[#897B6D]'
          }`}
        >
          作品档案 ({sessions.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('compare')}
          className={`min-h-[42px] rounded-xl px-2 text-xs font-medium transition-colors sm:text-sm ${
            subTab === 'compare' ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs' : 'text-[#897B6D]'
          }`}
        >
          首次 vs 最近 ({comparisonGroups.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('collections')}
          className={`min-h-[42px] rounded-xl px-2 text-xs font-medium transition-colors sm:text-sm ${
            subTab === 'collections' ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs' : 'text-[#897B6D]'
          }`}
        >
          季节合集
        </button>
      </div>

      {/* 视角 1：作品档案时间线 */}
      {subTab === 'timeline' && (
        <>
          <div className="paper-card flex flex-col gap-2.5 p-3.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#897B6D]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜菜名、版本或个人笔记..."
                className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/70 pl-9 pr-3 text-xs text-[#46382F]"
              />
            </div>

            <select
              value={occasionFilter}
              onChange={(e) => setOccasionFilter(e.target.value as 'all' | OccasionTag)}
              aria-label="季节或节日筛选"
              className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
            >
              <option value="all">全部手记与节日</option>
              {Object.entries(OCCASION_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {filteredSessions.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-7 w-7" strokeWidth={1.6} />}
              title={sessions.length === 0 ? '美食日记还是空白的' : '没有找到匹配的记录'}
              description={
                sessions.length === 0
                  ? '完成一次专注制作后会自动记下成品照与心得，你也可以点击右上角手动补记之前做过的美食。'
                  : '试试清空搜索关键字或切换全部季节标签。'
              }
              actionLabel={sessions.length === 0 ? '去选一道菜开始做' : '显示全部日记'}
              onAction={() => {
                if (sessions.length === 0) {
                  onNavigateToCreate();
                } else {
                  setSearchQuery('');
                  setOccasionFilter('all');
                }
              }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSessions.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => {
                    setEditingSession(session);
                    setSheetOpen(true);
                  }}
                  className="paper-card flex flex-col overflow-hidden p-4 text-left transition-colors hover:bg-[#FFFDF8]/90"
                >
                  <MediaImage
                    mediaId={session.finishedPhotoIds[0]}
                    alt={session.recipeTitleSnapshot}
                    aspectClassName="aspect-[4/3]"
                    fallbackTitle={session.recipeTitleSnapshot}
                  />

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#897B6D]">
                    <span className="font-mono-num">
                      {session.cookedAt.slice(0, 10)} · {session.actualMinutes} 分钟
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#80654F]">
                      <Star className="h-3.5 w-3.5 fill-[#80654F] text-[#80654F]" />
                      {session.satisfactionScore.toFixed(1)}
                    </span>
                  </div>

                  <h3 className="mt-1.5 line-clamp-1 font-serif-display text-lg font-semibold text-[#46382F]">
                    {session.recipeTitleSnapshot}
                  </h3>

                  <div className="mt-1 text-xs text-[#897B6D]">
                    <span>{session.recipeVersionSnapshot}</span>
                    {session.occasionTag !== 'none' && (
                      <>
                        <span className="mx-1.5">·</span>
                        <span>{OCCASION_LABELS[session.occasionTag]}</span>
                      </>
                    )}
                  </div>

                  {session.notes && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#46382F]/85">
                      {session.notes}
                    </p>
                  )}

                  {session.nextImprovements && (
                    <div className="mt-auto pt-2.5 text-[11px] text-[#80654F] line-clamp-1">
                      下次改进：{session.nextImprovements}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* 视角 2：首次 vs 最近双版本成长对比 */}
      {subTab === 'compare' && (
        <>
          {comparisonGroups.length === 0 || !activeComparison ? (
            <EmptyState
              icon={<GitCompare className="h-7 w-7" strokeWidth={1.6} />}
              title="还没有可对比的多次制作记录"
              description="当你把同一道食谱做过至少两次，这里会自动并排展示「第一次尝试」与「最近一次成品」的照片、五维评分变化和改进经验。"
              actionLabel="去开始制作或再做一次"
              onAction={onNavigateToCreate}
            />
          ) : (
            <div className="space-y-4">
              {comparisonGroups.length > 1 && (
                <div className="paper-card flex flex-wrap items-center justify-between gap-3 p-4">
                  <span className="text-xs font-medium text-[#897B6D]">
                    选择要回顾成长的菜品：
                  </span>
                  <select
                    value={activeComparison.key}
                    onChange={(e) => setSelectedCompareKey(e.target.value)}
                    aria-label="选择对比食谱"
                    className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-sm font-medium text-[#46382F]"
                  >
                    {comparisonGroups.map((g) => (
                      <option key={g.key} value={g.key}>
                        {g.title}（共制作 {g.count} 次）
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="paper-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DED0] pb-3">
                  <div>
                    <div className="text-xs font-medium text-[#80654F]">手艺成长双版本对照</div>
                    <h2 className="font-serif-display text-xl font-semibold text-[#46382F]">
                      {activeComparison.title}
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs text-[#897B6D]">
                    累计完成 {activeComparison.count} 次
                  </span>
                </div>

                {/* 平板左右双栏对比 / 手机上下堆叠 */}
                <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                  {[
                    {
                      badge: '第一次制作 · 起点',
                      session: activeComparison.first,
                    },
                    {
                      badge: `最近一次 · 第 ${activeComparison.count} 次`,
                      session: activeComparison.latest,
                    },
                  ].map(({badge, session}) => (
                    <div
                      key={session.id}
                      className="space-y-3 rounded-2xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#80654F]">{badge}</span>
                        <span className="font-mono-num text-[#897B6D]">
                          {session.cookedAt.slice(0, 10)} · {session.actualMinutes} 分钟
                        </span>
                      </div>

                      <MediaImage
                        mediaId={session.finishedPhotoIds[0]}
                        alt={badge}
                        aspectClassName="aspect-[4/3]"
                        fallbackTitle={session.recipeTitleSnapshot}
                      />

                      <div className="text-xs text-[#897B6D]">
                        使用版本：<strong className="text-[#46382F]">{session.recipeVersionSnapshot}</strong>
                      </div>

                      <div className="space-y-1.5 border-t border-[#E8DED0] pt-2.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#897B6D]">味道 / 外观 / 摆盘</span>
                          <span className="font-mono-num font-semibold text-[#46382F]">
                            {session.tasteScore} · {session.appearanceScore} · {session.platingScore}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#897B6D]">整体满意度</span>
                          <span className="font-mono-num font-semibold text-[#80654F]">
                            {session.satisfactionScore} / 5
                          </span>
                        </div>
                      </div>

                      {session.notes && (
                        <p className="text-xs leading-relaxed text-[#46382F]">
                          “{session.notes}”
                        </p>
                      )}
                      {session.nextImprovements && (
                        <div className="text-[11px] text-[#897B6D]">
                          复盘要点：{session.nextImprovements}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* 五维进步变化汇总 */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#E8DED0] pt-4 sm:grid-cols-5">
                  {[
                    {
                      label: '味道变化',
                      ...formatDelta(activeComparison.first.tasteScore, activeComparison.latest.tasteScore),
                    },
                    {
                      label: '外观变化',
                      ...formatDelta(
                        activeComparison.first.appearanceScore,
                        activeComparison.latest.appearanceScore,
                      ),
                    },
                    {
                      label: '摆盘变化',
                      ...formatDelta(activeComparison.first.platingScore, activeComparison.latest.platingScore),
                    },
                    {
                      label: '满足感',
                      ...formatDelta(
                        activeComparison.first.satisfactionScore,
                        activeComparison.latest.satisfactionScore,
                      ),
                    },
                    {
                      label: '耗时变化',
                      text:
                        activeComparison.latest.actualMinutes - activeComparison.first.actualMinutes === 0
                          ? '一致'
                          : `${activeComparison.latest.actualMinutes - activeComparison.first.actualMinutes > 0 ? '+' : ''}${
                              activeComparison.latest.actualMinutes - activeComparison.first.actualMinutes
                            } 分`,
                      tone:
                        activeComparison.latest.actualMinutes <= activeComparison.first.actualMinutes
                          ? 'text-[#6F7C5E]'
                          : 'text-[#897B6D]',
                    },
                  ].map((d) => (
                    <div
                      key={d.label}
                      className="rounded-xl border border-[#E8DED0] bg-[#FFFDF8] p-2.5 text-center"
                    >
                      <div className="text-[11px] text-[#897B6D]">{d.label}</div>
                      <div className={`font-mono-num mt-1 text-sm font-semibold ${d.tone}`}>
                        {d.text}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* 视角 3：季节与特殊日子合集 */}
      {subTab === 'collections' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {seasonalCollections.map((col) => (
            <section key={col.tag} className="paper-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#80654F]" />
                    <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                      {col.label}
                    </h2>
                  </div>
                  <span className="font-mono-num text-xs text-[#897B6D]">
                    {col.recipes.length} 配方 · {col.sessions.length} 成品
                  </span>
                </div>

                {col.totalCount === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-[#897B6D]">
                    暂无归档到此季节或纪念日的菜谱与成品。在编辑食谱或记录成品时选择对应标签即可自动汇入。
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 divide-y divide-[#E8DED0]">
                    {col.sessions.slice(0, 3).map((ses) => (
                      <button
                        key={ses.id}
                        type="button"
                        onClick={() => {
                          setEditingSession(ses);
                          setSheetOpen(true);
                        }}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 pt-2 text-left text-xs hover:opacity-80"
                      >
                        <span className="truncate font-medium text-[#46382F]">
                          {ses.recipeTitleSnapshot}
                        </span>
                        <span className="font-mono-num shrink-0 text-[#897B6D]">
                          <Calendar className="mr-1 inline h-3 w-3" />
                          {ses.cookedAt.slice(0, 10)}
                        </span>
                      </button>
                    ))}
                    {col.recipes.slice(0, 3).map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => onOpenRecipe(rec.id)}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 pt-2 text-left text-xs hover:opacity-80"
                      >
                        <span className="inline-flex items-center gap-1.5 truncate font-medium text-[#80654F]">
                          <ChefHat className="h-3.5 w-3.5 shrink-0" />
                          {rec.title}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#897B6D]" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      <JournalSessionSheet
        open={sheetOpen}
        editingSession={editingSession}
        recipes={recipes}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveSession}
        onDelete={handleDeleteSession}
        onOpenRecipe={onOpenRecipe}
      />
    </div>
  );
};
