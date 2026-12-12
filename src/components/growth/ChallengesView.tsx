import React, {useCallback, useEffect, useState} from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {challengesRepo, cookSessionsRepo} from '../../db/repositories';
import type {CookSession, WeeklyChallenge} from '../../types/models';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';

interface ChallengesViewProps {
  refreshToken: number;
  onDataChanged: () => void;
}

function getCurrentWeekRange(): {start: string; end: string} {
  const now = new Date();
  const day = now.getDay() || 7;
  const start = new Date(now);
  start.setDate(now.getDate() - (day - 1));
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

const CHALLENGE_IDEAS = [
  {
    title: '少刷手机，亲手完成 2 道自选美食',
    desc: '选两道藏在灵感库里的食谱，用专注制作模式完整做出来。',
    count: 2,
  },
  {
    title: '本周烘焙或手冲饮品 3 次',
    desc: '用 15-40 分钟的厨房时光替代晚间无意识刷视频。',
    count: 3,
  },
  {
    title: '消耗冰箱临期食材挑战',
    desc: '结合我的食材库存，用 1 周内到期的食材完成 2 餐料理。',
    count: 2,
  },
];

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  refreshToken,
  onDataChanged,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [challenges, setChallenges] = useState<WeeklyChallenge[]>([]);
  const [sessions, setSessions] = useState<CookSession[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetDesc, setTargetDesc] = useState('');
  const [targetCount, setTargetCount] = useState('2');
  const [weekStart, setWeekStart] = useState(() => getCurrentWeekRange().start);
  const [weekEnd, setWeekEnd] = useState(() => getCurrentWeekRange().end);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [chg, ses] = await Promise.all([challengesRepo.list(), cookSessionsRepo.list()]);
      setChallenges(chg);
      setSessions(ses);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载每周挑战失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshToken]);

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const count = Math.max(1, Math.min(21, Math.round(Number(targetCount) || 2)));
    const payload: WeeklyChallenge = {
      id: `chg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: title.trim(),
      targetDescription: targetDesc.trim() || '按照自己的节奏安心完成每一次动手制作。',
      targetCount: count,
      weekStartDate: weekStart,
      weekEndDate: weekEnd,
      completedSessionIds: [],
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
    await challengesRepo.save(payload);
    setTitle('');
    setTargetDesc('');
    setTargetCount('2');
    setCreateOpen(false);
    await loadData();
    onDataChanged();
    showToast(`已创建本周挑战「${payload.title}」。`);
  };

  const handleToggleSessionLink = async (
    challenge: WeeklyChallenge,
    sessionId: string,
  ) => {
    const exists = challenge.completedSessionIds.includes(sessionId);
    const nextIds = exists
      ? challenge.completedSessionIds.filter((id) => id !== sessionId)
      : [...challenge.completedSessionIds, sessionId];

    const updated: WeeklyChallenge = {
      ...challenge,
      completedSessionIds: nextIds,
      isCompleted: nextIds.length >= challenge.targetCount,
      updatedAt: new Date().toISOString(),
    };
    await challengesRepo.save(updated);
    setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    onDataChanged();
  };

  const handleToggleComplete = async (challenge: WeeklyChallenge) => {
    const updated: WeeklyChallenge = {
      ...challenge,
      isCompleted: !challenge.isCompleted,
      updatedAt: new Date().toISOString(),
    };
    await challengesRepo.save(updated);
    setChallenges((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    onDataChanged();
    showToast(updated.isCompleted ? '本周挑战已完成！' : '已重新打开挑战。');
  };

  const handleDelete = async (id: string) => {
    await challengesRepo.remove(id);
    setChallenges((prev) => prev.filter((c) => c.id !== id));
    onDataChanged();
    showToast('已删除该每周挑战。', 'info');
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-48 animate-pulse rounded-xl bg-[#EFE8DC]" />
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            每周美食挑战
          </h1>
          <p className="mt-1 text-xs text-[#897B6D]">
            给自己定一个温柔可达成的小目标，把每周几十分钟还给厨房烟火气。
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>设定本周挑战</span>
        </button>
      </div>

      {/* 新建挑战表单 */}
      {createOpen && (
        <form onSubmit={handleCreateChallenge} className="paper-card space-y-4 p-5">
          <div className="text-xs font-medium text-[#80654F]">
            快速套用灵感或自定义目标：
          </div>
          <div className="flex flex-wrap gap-2">
            {CHALLENGE_IDEAS.map((idea) => (
              <button
                key={idea.title}
                type="button"
                onClick={() => {
                  setTitle(idea.title);
                  setTargetDesc(idea.desc);
                  setTargetCount(String(idea.count));
                }}
                className="min-h-[36px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs text-[#46382F] hover:bg-[#EFE8DC]"
              >
                {idea.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                挑战主题 *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：本周尝试亲手做一道面包与一杯手冲"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                目标完成次数
              </label>
              <input
                type="number"
                min={1}
                max={21}
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">开始日期</label>
              <input
                type="date"
                value={weekStart}
                onChange={(e) => setWeekStart(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">结束日期</label>
              <input
                type="date"
                value={weekEnd}
                onChange={(e) => setWeekEnd(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
              />
            </div>
          </div>

          <textarea
            rows={2}
            value={targetDesc}
            onChange={(e) => setTargetDesc(e.target.value)}
            placeholder="补充描述（选填）：这周想特别练习的手感或食材"
            className="w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2 text-sm text-[#46382F]"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 text-xs font-medium text-[#46382F]"
            >
              取消
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#80654F] px-5 text-sm font-medium text-[#FFFDF8]"
            >
              创建挑战
            </button>
          </div>
        </form>
      )}

      {/* 挑战列表 */}
      {challenges.length === 0 ? (
        <EmptyState
          icon={<Target className="h-7 w-7" strokeWidth={1.6} />}
          title="尚未设定每周美食挑战"
          description="没有打卡压力，只为记录你把线上灵感变成真实菜肴的小小节奏。点击上方按钮设下本周的第一个目标。"
          actionLabel="设定本周第一个挑战"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-4">
          {challenges.map((chg) => {
            const doneCount = chg.completedSessionIds.length;
            const pct = Math.min(
              100,
              Math.round((doneCount / Math.max(1, chg.targetCount)) * 100),
            );

            return (
              <section key={chg.id} className="paper-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#897B6D]">
                      <Calendar className="h-3.5 w-3.5 text-[#80654F]" />
                      <span className="font-mono-num">
                        {chg.weekStartDate} ~ {chg.weekEndDate}
                      </span>
                      <span>·</span>
                      <span
                        className={`font-semibold ${
                          chg.isCompleted ? 'text-[#6F7C5E]' : 'text-[#80654F]'
                        }`}
                      >
                        {chg.isCompleted ? '已达成' : '进行中'}
                      </span>
                    </div>
                    <h2 className="mt-1 font-serif-display text-xl font-semibold text-[#46382F]">
                      {chg.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#897B6D]">
                      {chg.targetDescription}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(chg)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
                        chg.isCompleted
                          ? 'border-[#A8B09A] bg-[#A8B09A]/25 text-[#46382F]'
                          : 'border-[#E8DED0] bg-[#F7F2E9] text-[#46382F]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#6F7C5E]" />
                      <span>{chg.isCompleted ? '已达成' : '标记完成'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(chg.id)}
                      aria-label={`删除挑战 ${chg.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DED0] bg-[#FFFDF8] text-[#897B6D] hover:text-[#C47861]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 进度条 */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#897B6D]">关联日记真实作品进度</span>
                    <span className="font-mono-num font-semibold text-[#46382F]">
                      {doneCount} / {chg.targetCount} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                    <div
                      className={`h-full transition-all ${
                        chg.isCompleted ? 'bg-[#6F7C5E]' : 'bg-[#80654F]'
                      }`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>

                {/* 勾选真实作品计入本周挑战 */}
                <div className="mt-4 border-t border-[#E8DED0] pt-3">
                  <div className="mb-2 text-xs font-medium text-[#897B6D]">
                    勾选「美食日记」中的作品计入本次挑战：
                  </div>
                  {sessions.length === 0 ? (
                    <div className="text-xs text-[#897B6D]">
                      暂无已完成的制作日记；制作完成后可回来勾选关联进度。
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {sessions.slice(0, 8).map((ses) => {
                        const checked = chg.completedSessionIds.includes(ses.id);
                        return (
                          <button
                            key={ses.id}
                            type="button"
                            onClick={() => handleToggleSessionLink(chg, ses.id)}
                            className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                              checked
                                ? 'border-[#A8B09A] bg-[#A8B09A]/20 text-[#46382F]'
                                : 'border-[#E8DED0] bg-[#F7F2E9]/70 text-[#46382F]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? 'border-[#6F7C5E] bg-[#6F7C5E] text-[#FFFDF8]'
                                    : 'border-[#80654F]/45'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                              <span className="truncate font-medium">
                                {ses.recipeTitleSnapshot}
                              </span>
                            </span>
                            <span className="font-mono-num shrink-0 text-[11px] text-[#897B6D]">
                              {ses.cookedAt.slice(5, 10)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
