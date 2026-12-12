import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {skillsRepo} from '../../db/repositories';
import type {Skill, SkillDomain, SkillStatus} from '../../types/models';
import {ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';

interface SkillsViewProps {
  refreshToken: number;
  onDataChanged: () => void;
}

const DOMAIN_META: Array<{id: SkillDomain; label: string; desc: string}> = [
  {id: 'baking', label: '烘焙面包与蛋糕', desc: '揉面、控温、打发与裱花'},
  {id: 'beverage', label: '手冲咖啡与饮品', desc: '奶泡绵密度、萃取与风味糖浆'},
  {id: 'cooking', label: '家常与进阶料理', desc: '刀工切配、火候煎炒、调味摆盘'},
  {id: 'dessert', label: '法式与低温甜品', desc: '慕斯乳化、布丁、吉利丁与巧克力调温'},
];

const STATUS_LABEL: Record<SkillStatus, string> = {
  unlearned: '未开始',
  practicing: '练习中',
  mastered: '已掌握',
};

export const SkillsView: React.FC<SkillsViewProps> = ({
  refreshToken,
  onDataChanged,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [domainFilter, setDomainFilter] = useState<'all' | SkillDomain>('all');

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // 新增自定义技能
  const [newSkillOpen, setNewSkillOpen] = useState(false);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillDomain, setNewSkillDomain] = useState<SkillDomain>('baking');

  const loadSkills = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await skillsRepo.list();
      setSkills(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载技能树失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSkills();
  }, [loadSkills, refreshToken]);

  const stats = useMemo(() => {
    const mastered = skills.filter((s) => s.status === 'mastered').length;
    const practicing = skills.filter((s) => s.status === 'practicing').length;
    return {total: skills.length, mastered, practicing};
  }, [skills]);

  const visibleDomains = useMemo(
    () =>
      domainFilter === 'all'
        ? DOMAIN_META
        : DOMAIN_META.filter((d) => d.id === domainFilter),
    [domainFilter],
  );

  const handleSetStatus = async (skill: Skill, status: SkillStatus) => {
    const now = new Date().toISOString();
    const updated: Skill = {
      ...skill,
      status,
      learnedDate:
        status === 'mastered'
          ? skill.learnedDate || now.slice(0, 10)
          : status === 'unlearned'
            ? undefined
            : skill.learnedDate,
      updatedAt: now,
    };
    await skillsRepo.save(updated);
    setSkills((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    onDataChanged();
    showToast(`「${skill.name}」已标记为「${STATUS_LABEL[status]}」。`);
  };

  const handleSaveNote = async (skill: Skill) => {
    const updated: Skill = {
      ...skill,
      reflectionNotes: noteDraft.trim(),
      updatedAt: new Date().toISOString(),
    };
    await skillsRepo.save(updated);
    setSkills((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setEditingNoteId(null);
    onDataChanged();
    showToast('已保存技能手账笔记。');
  };

  const handleAddCustomSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    const now = new Date().toISOString();
    const item: Skill = {
      id: `skill_custom_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      domain: newSkillDomain,
      name: newSkillName.trim(),
      status: 'practicing',
      reflectionNotes: '',
      updatedAt: now,
    };
    await skillsRepo.save(item);
    setSkills((prev) => [...prev, item]);
    setNewSkillName('');
    setNewSkillOpen(false);
    onDataChanged();
    showToast(`已新增技能「${item.name}」。`);
  };

  const handleDeleteCustomSkill = async (skill: Skill) => {
    await skillsRepo.remove(skill.id);
    setSkills((prev) => prev.filter((s) => s.id !== skill.id));
    onDataChanged();
    showToast(`已移除自定义技能「${skill.name}」。`, 'info');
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
    return <ErrorBanner message={error} onRetry={loadSkills} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            我的厨房技能树
          </h1>
          <div className="mt-1 text-xs text-[#897B6D]">
            由你亲自点亮每一项掌握技能：已掌握{' '}
            <strong className="font-mono-num text-[#6F7C5E]">{stats.mastered}</strong>
            <span className="mx-1.5">·</span>
            练习中 <strong className="font-mono-num text-[#80654F]">{stats.practicing}</strong>
            <span className="mx-1.5">·</span>
            共 <strong className="font-mono-num text-[#46382F]">{stats.total}</strong> 项
          </div>
        </div>

        <button
          type="button"
          onClick={() => setNewSkillOpen((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>添加自定义技能</span>
        </button>
      </div>

      {/* 新增自定义技能抽屉 */}
      {newSkillOpen && (
        <form
          onSubmit={handleAddCustomSkill}
          className="paper-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={newSkillName}
            onChange={(e) => setNewSkillName(e.target.value)}
            placeholder="输入你想积累的技能（例如：司康折叠、意式低温慢煮）"
            className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] sm:col-span-6"
          />
          <select
            value={newSkillDomain}
            onChange={(e) => setNewSkillDomain(e.target.value as SkillDomain)}
            aria-label="选择技能领域"
            className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] sm:col-span-3"
          >
            {DOMAIN_META.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-3">
            <button
              type="submit"
              className="min-h-[44px] flex-1 rounded-xl bg-[#80654F] text-xs font-medium text-[#FFFDF8]"
            >
              确认添加
            </button>
            <button
              type="button"
              onClick={() => setNewSkillOpen(false)}
              className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs text-[#897B6D]"
            >
              取消
            </button>
          </div>
        </form>
      )}

      {/* 领域筛选条 */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setDomainFilter('all')}
          className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 text-xs font-medium ${
            domainFilter === 'all'
              ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
              : 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F]'
          }`}
        >
          全部领域 ({skills.length})
        </button>
        {DOMAIN_META.map((d) => {
          const domainSkills = skills.filter((s) => s.domain === d.id);
          const masteredCount = domainSkills.filter((s) => s.status === 'mastered').length;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => setDomainFilter(d.id)}
              className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 text-xs font-medium ${
                domainFilter === d.id
                  ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                  : 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F]'
              }`}
            >
              {d.label} ({masteredCount}/{domainSkills.length})
            </button>
          );
        })}
      </div>

      {/* 领域卡片分组 */}
      <div className="space-y-6">
        {visibleDomains.map((domain) => {
          const list = skills.filter((s) => s.domain === domain.id);
          const masteredCount = list.filter((s) => s.status === 'mastered').length;
          const pct = list.length > 0 ? Math.round((masteredCount / list.length) * 100) : 0;

          return (
            <section key={domain.id} className="paper-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8DED0] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#80654F]" />
                    <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                      {domain.label}
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-[#897B6D]">{domain.desc}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono-num text-sm font-semibold text-[#46382F]">
                    {masteredCount} / {list.length}
                  </span>
                  <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#EFE8DC]">
                    <div
                      className="h-full bg-[#A8B09A] transition-all"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {list.map((skill) => {
                  const isEditing = editingNoteId === skill.id;
                  const isCustom = skill.id.startsWith('skill_custom_');

                  return (
                    <div
                      key={skill.id}
                      className="rounded-2xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {skill.status === 'mastered' ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#6F7C5E]" />
                          ) : skill.status === 'practicing' ? (
                            <Clock className="h-5 w-5 shrink-0 text-[#80654F]" />
                          ) : (
                            <Circle className="h-5 w-5 shrink-0 text-[#897B6D]/60" />
                          )}
                          <div>
                            <div className="text-sm font-semibold text-[#46382F]">
                              {skill.name}
                            </div>
                            {skill.learnedDate && (
                              <div className="font-mono-num text-[11px] text-[#6F7C5E]">
                                掌握于 {skill.learnedDate}
                              </div>
                            )}
                          </div>
                        </div>

                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomSkill(skill)}
                            aria-label={`删除 ${skill.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#897B6D] hover:text-[#C47861]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {/* 三态手工切换 */}
                      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl border border-[#E8DED0] bg-[#EFE8DC] p-1">
                        {(['unlearned', 'practicing', 'mastered'] as SkillStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleSetStatus(skill, st)}
                              className={`min-h-[34px] rounded-lg text-xs font-medium transition-colors ${
                                skill.status === st
                                  ? st === 'mastered'
                                    ? 'bg-[#6F7C5E] text-[#FFFDF8]'
                                    : st === 'practicing'
                                      ? 'bg-[#80654F] text-[#FFFDF8]'
                                      : 'bg-[#FFFDF8] text-[#46382F]'
                                  : 'text-[#897B6D]'
                              }`}
                            >
                              {STATUS_LABEL[st]}
                            </button>
                          ),
                        )}
                      </div>

                      {/* 心得笔记 */}
                      {isEditing ? (
                        <div className="mt-3 space-y-2">
                          <textarea
                            rows={2}
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            placeholder="记下关键温度、时间或手感要领..."
                            className="w-full rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 py-2 text-xs text-[#46382F]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="min-h-[34px] rounded-lg px-2.5 text-xs text-[#897B6D]"
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveNote(skill)}
                              className="min-h-[34px] rounded-lg bg-[#80654F] px-3 text-xs font-medium text-[#FFFDF8]"
                            >
                              保存笔记
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(skill.id);
                            setNoteDraft(skill.reflectionNotes);
                          }}
                          className="mt-2.5 w-full text-left text-xs leading-relaxed text-[#897B6D] hover:text-[#46382F]"
                        >
                          {skill.reflectionNotes
                            ? `心得：${skill.reflectionNotes}`
                            : '+ 点击记录你的火候与手法心得'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
