import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  challengesRepo,
  cookSessionsRepo,
  inspirationsRepo,
  pantryRepo,
  recipesRepo,
  screenTimeRepo,
  skillsRepo,
} from '../../db/repositories';
import type {
  CookSession,
  Inspiration,
  PantryItem,
  Recipe,
  ScreenTimeLog,
  Skill,
  WeeklyChallenge,
} from '../../types/models';
import {ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';

interface AchievementsViewProps {
  refreshToken: number;
  onDataChanged: () => void;
}

interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  progressText: string;
  unlocked: boolean;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  refreshToken,
  onDataChanged,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<CookSession[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [inspirations, setInspirations] = useState<Inspiration[]>([]);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [challenges, setChallenges] = useState<WeeklyChallenge[]>([]);
  const [screenLogs, setScreenLogs] = useState<ScreenTimeLog[]>([]);

  const [minutesInput, setMinutesInput] = useState('30');
  const [noteInput, setNoteInput] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ses, rec, insp, pan, skl, chg, stl] = await Promise.all([
        cookSessionsRepo.list(),
        recipesRepo.list(),
        inspirationsRepo.list(),
        pantryRepo.list(),
        skillsRepo.list(),
        challengesRepo.list(),
        screenTimeRepo.list(),
      ]);
      setSessions(ses);
      setRecipes(rec);
      setInspirations(insp);
      setPantry(pan);
      setSkills(skl);
      setChallenges(chg);
      setScreenLogs(stl);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载生活成就数据失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  const metrics = useMemo(() => {
    const totalCookingMinutes = sessions.reduce((acc, s) => acc + s.actualMinutes, 0);
    const totalReducedMinutes = screenLogs.reduce((acc, l) => acc + l.reducedMinutes, 0);
    const masteredSkillsCount = skills.filter((s) => s.status === 'mastered').length;
    const derivedVersionsCount = recipes.filter((r) => Boolean(r.parentRecipeId)).length;
    const convertedInspirationsCount = inspirations.filter((i) =>
      Boolean(i.linkedRecipeId),
    ).length;
    const completedChallengesCount = challenges.filter((c) => c.isCompleted).length;

    // 计算同菜品制作 >= 2 次的数量
    const countMap = new Map<string, number>();
    for (const s of sessions) {
      const key = s.recipeId || s.recipeTitleSnapshot;
      countMap.set(key, (countMap.get(key) ?? 0) + 1);
    }
    const maxSingleRecipeRepeats = Math.max(0, ...countMap.values());

    return {
      totalCookingMinutes,
      totalReducedMinutes,
      masteredSkillsCount,
      derivedVersionsCount,
      convertedInspirationsCount,
      completedChallengesCount,
      maxSingleRecipeRepeats,
    };
  }, [sessions, screenLogs, skills, recipes, inspirations, challenges]);

  const badges: AchievementBadge[] = useMemo(
    () => [
      {
        id: 'badge_first_cook',
        title: '第一次亲手完成',
        description: '从屏幕灵感走进厨房，完成第 1 次真实制作并存入日记。',
        progressText: `${Math.min(1, sessions.length)} / 1 次`,
        unlocked: sessions.length >= 1,
      },
      {
        id: 'badge_ten_cooks',
        title: '十刻烟火气',
        description: '累计在厨房亲手完成 10 次料理、烘焙或饮品制作。',
        progressText: `${Math.min(10, sessions.length)} / 10 次`,
        unlocked: sessions.length >= 10,
      },
      {
        id: 'badge_repeat_mastery',
        title: '手艺进阶对照',
        description: '对同一道食谱完成至少 2 次制作，解锁「首次 vs 最近」成长对比。',
        progressText: `${Math.min(2, metrics.maxSingleRecipeRepeats)} / 2 次`,
        unlocked: metrics.maxSingleRecipeRepeats >= 2,
      },
      {
        id: 'badge_recipe_lab',
        title: '私人配方实验室',
        description: '基于原配方派生出至少 1 个专属改良版本（如减糖或换料）。',
        progressText: `${Math.min(1, metrics.derivedVersionsCount)} / 1 个改版`,
        unlocked: metrics.derivedVersionsCount >= 1,
      },
      {
        id: 'badge_insp_to_table',
        title: '把心动做成美味',
        description: '将收集的线上灵感整理转化成 1 份属于自己的离线食谱。',
        progressText: `${Math.min(1, metrics.convertedInspirationsCount)} / 1 份转化`,
        unlocked: metrics.convertedInspirationsCount >= 1,
      },
      {
        id: 'badge_pantry_keeper',
        title: '珍惜每一份食材',
        description: '在「我的食材」中精细管理至少 5 种厨房常用原料。',
        progressText: `${Math.min(5, pantry.length)} / 5 种食材`,
        unlocked: pantry.length >= 5,
      },
      {
        id: 'badge_skill_three',
        title: '三项拿手本领',
        description: '在技能树中亲手点亮「已掌握」至少 3 项厨房技能。',
        progressText: `${Math.min(3, metrics.masteredSkillsCount)} / 3 项`,
        unlocked: metrics.masteredSkillsCount >= 3,
      },
      {
        id: 'badge_weekly_challenge',
        title: '温柔的坚持',
        description: '完成至少 1 个你自己设定的每周美食挑战。',
        progressText: `${Math.min(1, metrics.completedChallengesCount)} / 1 次挑战`,
        unlocked: metrics.completedChallengesCount >= 1,
      },
      {
        id: 'badge_screen_free',
        title: '放下手机的一小时',
        description: '手动记录累计减少无意识刷手机时长达到 60 分钟以上。',
        progressText: `${Math.min(60, metrics.totalReducedMinutes)} / 60 分钟`,
        unlocked: metrics.totalReducedMinutes >= 60,
      },
    ],
    [sessions.length, pantry.length, metrics],
  );

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const handleAddScreenLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(minutesInput);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const now = new Date().toISOString();
    await screenTimeRepo.save({
      id: `stl_${Date.now()}`,
      date: now.slice(0, 10),
      reducedMinutes: Math.round(mins),
      note: noteInput.trim() || '下厨或备料替代刷手机',
      updatedAt: now,
    });
    setNoteInput('');
    await loadData();
    onDataChanged();
    showToast(`已记下少刷手机 ${Math.round(mins)} 分钟。`);
  };

  const handleDeleteScreenLog = async (id: string) => {
    await screenTimeRepo.remove(id);
    await loadData();
    onDataChanged();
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
          生活成就与减屏回顾
        </h1>
        <p className="mt-1 text-xs text-[#897B6D]">
          所有数字与徽章均严格根据你的真实本地记录计算，绝不虚构任何打卡与统计。
        </p>
      </div>

      {/* 四项真实累计指标 */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="paper-card p-4">
          <div className="text-xs text-[#897B6D]">累计亲手制作</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-mono-num text-2xl font-semibold text-[#46382F]">
              {sessions.length}
            </span>
            <span className="text-xs text-[#897B6D]">次成品</span>
          </div>
        </div>

        <div className="paper-card p-4">
          <div className="text-xs text-[#897B6D]">累计灶台专注</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-mono-num text-2xl font-semibold text-[#46382F]">
              {(metrics.totalCookingMinutes / 60).toFixed(1)}
            </span>
            <span className="text-xs text-[#897B6D]">小时</span>
          </div>
        </div>

        <div className="paper-card p-4">
          <div className="text-xs text-[#897B6D]">手动少刷手机</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-mono-num text-2xl font-semibold text-[#6F7C5E]">
              {(metrics.totalReducedMinutes / 60).toFixed(1)}
            </span>
            <span className="text-xs text-[#897B6D]">小时</span>
          </div>
        </div>

        <div className="paper-card p-4">
          <div className="text-xs text-[#897B6D]">点亮生活徽章</div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="font-mono-num text-2xl font-semibold text-[#80654F]">
              {unlockedCount}
            </span>
            <span className="text-xs text-[#897B6D]">/ {badges.length}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 左栏（7列）：生活成就徽章墙 */}
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#80654F]" />
            <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
              厨房成长徽章 ({unlockedCount}/{badges.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`paper-card flex flex-col justify-between p-4 ${
                  badge.unlocked ? 'bg-[#FFFDF8]' : 'bg-[#F7F2E9]/70 opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-serif-display text-base font-semibold text-[#46382F]">
                      {badge.title}
                    </div>
                    {badge.unlocked ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#6F7C5E]" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-[#897B6D]" />
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#897B6D]">
                    {badge.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#E8DED0] pt-2.5 text-[11px]">
                  <span
                    className={`font-semibold ${
                      badge.unlocked ? 'text-[#6F7C5E]' : 'text-[#897B6D]'
                    }`}
                  >
                    {badge.unlocked ? '已点亮' : '进行中'}
                  </span>
                  <span className="font-mono-num text-[#46382F]">
                    {badge.progressText}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 右栏（5列）：少刷手机专注记录本 */}
        <section className="space-y-4 lg:col-span-5">
          <div className="paper-card p-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-[#80654F]" />
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                少刷手机手账记录
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#897B6D]">
              受浏览器与系统隐私限制，App 无法读取你手机系统的屏幕使用时间，因此这里完全由你诚实记录每次用做饭替代刷手机的专注分钟数。
            </p>

            <form onSubmit={handleAddScreenLog} className="mt-4 space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={minutesInput}
                  onChange={(e) => setMinutesInput(e.target.value)}
                  aria-label="减少刷手机分钟数"
                  className="font-mono-num min-h-[44px] w-24 shrink-0 rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-center text-sm text-[#46382F]"
                />
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="在厨房做了什么？（如：揉面 40 分钟）"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
              >
                <Plus className="h-4 w-4" />
                <span>记下今天的专注时间</span>
              </button>
            </form>

            <div className="mt-4 border-t border-[#E8DED0] pt-3">
              <div className="mb-2 text-xs font-medium text-[#897B6D]">
                最近记录 ({screenLogs.length})
              </div>
              {screenLogs.length === 0 ? (
                <div className="text-xs text-[#897B6D]">
                  还没有手动减屏记录，今天做完一道菜后不妨记一笔。
                </div>
              ) : (
                <div className="divide-y divide-[#E8DED0]">
                  {screenLogs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#46382F]">
                          {log.note}
                        </div>
                        <div className="font-mono-num mt-0.5 text-[11px] text-[#897B6D]">
                          <Clock className="mr-1 inline h-3 w-3" />
                          {log.date} · {log.reducedMinutes} 分钟
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteScreenLog(log.id)}
                        aria-label="删除此条记录"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#897B6D] hover:text-[#C47861]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
