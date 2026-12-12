import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  ChefHat,
  Trash2,
  X,
} from 'lucide-react';
import {saveImageMedia} from '../../services/mediaStorage';
import type {CookSession, OccasionTag, Recipe} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {useToast} from '../layout/ToastContext';

interface JournalSessionSheetProps {
  open: boolean;
  editingSession: CookSession | null;
  recipes: Recipe[];
  onClose: () => void;
  onSave: (session: CookSession) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenRecipe?: (recipeId: string) => void;
}

const OCCASION_OPTIONS: Array<{value: OccasionTag; label: string}> = [
  {value: 'none', label: '日常手记'},
  {value: 'spring', label: '春季时令'},
  {value: 'summer', label: '夏日清凉'},
  {value: 'autumn', label: '秋实丰收'},
  {value: 'winter', label: '冬季暖食'},
  {value: 'christmas', label: '圣诞节'},
  {value: 'birthday', label: '生日菜单'},
  {value: 'anniversary', label: '纪念日'},
  {value: 'special_menu', label: '特殊菜单'},
];

export const JournalSessionSheet: React.FC<JournalSessionSheetProps> = ({
  open,
  editingSession,
  recipes,
  onClose,
  onSave,
  onDelete,
  onOpenRecipe,
}) => {
  const {showToast} = useToast();
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [titleSnapshot, setTitleSnapshot] = useState('');
  const [versionSnapshot, setVersionSnapshot] = useState('家庭手记');
  const [cookedDate, setCookedDate] = useState('');
  const [actualMinutes, setActualMinutes] = useState('30');
  const [finishedPhotoIds, setFinishedPhotoIds] = useState<string[]>([]);
  const [tasteScore, setTasteScore] = useState(4.5);
  const [appearanceScore, setAppearanceScore] = useState(4.5);
  const [platingScore, setPlatingScore] = useState(4);
  const [difficultyScore, setDifficultyScore] = useState(3);
  const [satisfactionScore, setSatisfactionScore] = useState(4.5);
  const [occasionTag, setOccasionTag] = useState<OccasionTag>('none');
  const [notes, setNotes] = useState('');
  const [issuesEncountered, setIssuesEncountered] = useState('');
  const [nextImprovements, setNextImprovements] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    if (editingSession) {
      setSelectedRecipeId(editingSession.recipeId);
      setTitleSnapshot(editingSession.recipeTitleSnapshot);
      setVersionSnapshot(editingSession.recipeVersionSnapshot);
      setCookedDate(editingSession.cookedAt.slice(0, 10));
      setActualMinutes(String(editingSession.actualMinutes));
      setFinishedPhotoIds([...editingSession.finishedPhotoIds]);
      setTasteScore(editingSession.tasteScore);
      setAppearanceScore(editingSession.appearanceScore);
      setPlatingScore(editingSession.platingScore);
      setDifficultyScore(editingSession.difficultyScore);
      setSatisfactionScore(editingSession.satisfactionScore);
      setOccasionTag(editingSession.occasionTag);
      setNotes(editingSession.notes);
      setIssuesEncountered(editingSession.issuesEncountered);
      setNextImprovements(editingSession.nextImprovements);
    } else {
      const firstRec = recipes[0];
      setSelectedRecipeId(firstRec?.id ?? '');
      setTitleSnapshot(firstRec?.title ?? '');
      setVersionSnapshot(firstRec?.versionLabel ?? '原版基础方');
      setCookedDate(new Date().toISOString().slice(0, 10));
      setActualMinutes(
        firstRec ? String(firstRec.prepMinutes + firstRec.cookMinutes) : '30',
      );
      setFinishedPhotoIds([]);
      setTasteScore(4.5);
      setAppearanceScore(4.5);
      setPlatingScore(4);
      setDifficultyScore(3);
      setSatisfactionScore(5);
      setOccasionTag(firstRec?.occasionTag ?? 'none');
      setNotes('');
      setIssuesEncountered('');
      setNextImprovements('');
    }
  }, [open, editingSession, recipes]);

  if (!open) return null;

  const handleRecipeSelect = (recId: string) => {
    setSelectedRecipeId(recId);
    const found = recipes.find((r) => r.id === recId);
    if (found) {
      setTitleSnapshot(found.title);
      setVersionSnapshot(found.versionLabel);
      setOccasionTag(found.occasionTag);
      if (!editingSession) {
        setActualMinutes(String(found.prepMinutes + found.cookMinutes));
      }
    }
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const added: string[] = [];
      for (const file of files) {
        const asset = await saveImageMedia(file);
        added.push(asset.id);
      }
      setFinishedPhotoIds((prev) => [...prev, ...added]);
      showToast(`已添加 ${added.length} 张成品图。`);
    } catch {
      showToast('照片保存失败', 'error');
    }
  };

  const handleRemovePhoto = (pid: string) => {
    setFinishedPhotoIds((prev) => prev.filter((id) => id !== pid));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleSnapshot.trim()) {
      showToast('请填写这道作品的名称。', 'error');
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const matchedRecipe = recipes.find((r) => r.id === selectedRecipeId);
      const isoCookedAt = cookedDate
        ? `${cookedDate}T${editingSession ? editingSession.cookedAt.slice(11) : '12:00:00.000Z'}`
        : now;

      const payload: CookSession = {
        id:
          editingSession?.id ??
          `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recipeId: selectedRecipeId || editingSession?.recipeId || `custom_${Date.now()}`,
        recipeTitleSnapshot: titleSnapshot.trim(),
        recipeVersionSnapshot: versionSnapshot.trim() || '手记版本',
        finishedPhotoIds,
        cookedAt: isoCookedAt,
        actualMinutes: Math.max(1, Math.round(Number(actualMinutes) || 20)),
        usedIngredientsSnapshot:
          editingSession?.usedIngredientsSnapshot ??
          matchedRecipe?.ingredients.map((i) => ({...i})) ??
          [],
        tasteScore,
        appearanceScore,
        platingScore,
        difficultyScore,
        satisfactionScore,
        notes: notes.trim(),
        issuesEncountered: issuesEncountered.trim(),
        nextImprovements: nextImprovements.trim(),
        occasionTag,
        createdAt: editingSession?.createdAt ?? now,
        updatedAt: now,
      };

      await onSave(payload);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存日记失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const linkedRecipeExists = recipes.some((r) => r.id === selectedRecipeId);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 md:items-center md:p-4">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
        <div className="flex items-center justify-between border-b border-[#E8DED0] pb-3">
          <div>
            <h2 className="font-serif-display text-xl font-semibold text-[#46382F]">
              {editingSession ? '编辑成品手账' : '手动补记一次制作'}
            </h2>
            <p className="mt-0.5 text-xs text-[#897B6D]">
              照片、评分、心得与下次改进都会长久保留在你的私人厨房档案。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 关联食谱与作品名 */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {recipes.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                  关联私人食谱（选填）
                </label>
                <select
                  value={selectedRecipeId}
                  onChange={(e) => handleRecipeSelect(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs text-[#46382F]"
                >
                  <option value="">不关联已有食谱（自由记录）</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} · {r.versionLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={recipes.length === 0 ? 'sm:col-span-2' : ''}>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                作品名称 *
              </label>
              <input
                type="text"
                required
                value={titleSnapshot}
                onChange={(e) => setTitleSnapshot(e.target.value)}
                placeholder="例如：海盐巴斯克芝士蛋糕"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">制作日期</label>
              <input
                type="date"
                value={cookedDate}
                onChange={(e) => setCookedDate(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">实际用时(分)</label>
              <input
                type="number"
                min={1}
                max={600}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">配方版本</label>
              <input
                type="text"
                value={versionSnapshot}
                onChange={(e) => setVersionSnapshot(e.target.value)}
                placeholder="v1 / 减糖版"
                className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">季节 / 纪念标签</label>
              <select
                value={occasionTag}
                onChange={(e) => setOccasionTag(e.target.value as OccasionTag)}
                className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-2.5 text-xs text-[#46382F]"
              >
                {OCCASION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 成品照片 */}
          <div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleUploadPhotos}
              className="hidden"
            />
            {finishedPhotoIds.length > 0 ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {finishedPhotoIds.map((pid) => (
                    <div key={pid} className="relative">
                      <MediaImage
                        mediaId={pid}
                        alt="成品照片"
                        aspectClassName="aspect-[4/3]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(pid)}
                        aria-label="移除该照片"
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#46382F]/80 text-[#FFFDF8]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="min-h-[40px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3.5 text-xs font-medium text-[#46382F]"
                >
                  + 继续上传成品照片
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex min-h-[88px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#80654F]/45 bg-[#F7F2E9] p-4 text-xs text-[#46382F]"
              >
                <Camera className="h-5 w-5 text-[#80654F]" />
                <span>上传本次成品照片（支持多张）</span>
              </button>
            )}
          </div>

          {/* 5 维度评分 */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {[
              {label: '味道', val: tasteScore, set: setTasteScore},
              {label: '外观', val: appearanceScore, set: setAppearanceScore},
              {label: '摆盘', val: platingScore, set: setPlatingScore},
              {label: '制作难度', val: difficultyScore, set: setDifficultyScore},
              {label: '整体满足', val: satisfactionScore, set: setSatisfactionScore},
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-2.5"
              >
                <div className="flex justify-between text-xs">
                  <span className="text-[#897B6D]">{m.label}</span>
                  <span className="font-mono-num font-semibold text-[#46382F]">
                    {m.val}/5
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={0.5}
                  value={m.val}
                  onChange={(e) => m.set(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#80654F]"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#897B6D]">
              口感与心情随笔
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="出炉时的香气、甜度、和谁一起分享..."
              className="w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2 text-sm text-[#46382F]"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                遇到的小状况
              </label>
              <input
                type="text"
                value={issuesEncountered}
                onChange={(e) => setIssuesEncountered(e.target.value)}
                placeholder="例如：上色略快、蛋白霜打过头"
                className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#897B6D]">
                下次想如何调整
              </label>
              <input
                type="text"
                value={nextImprovements}
                onChange={(e) => setNextImprovements(e.target.value)}
                placeholder="例如：糖减 10g，最后 5 分钟盖锡纸"
                className="min-h-[42px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8DED0] pt-4">
            <div className="flex items-center gap-2">
              {editingSession &&
                (!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 text-xs font-medium text-[#897B6D] hover:text-[#C47861]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>删除日记</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(editingSession.id);
                      onClose();
                    }}
                    className="min-h-[44px] rounded-xl bg-[#C47861] px-4 text-xs font-medium text-[#FFFDF8]"
                  >
                    确认删除这条记录
                  </button>
                ))}

              {editingSession && linkedRecipeExists && onOpenRecipe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRecipe(selectedRecipeId);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3.5 text-xs font-medium text-[#46382F]"
                >
                  <ChefHat className="h-4 w-4 text-[#80654F]" />
                  <span>查看原食谱</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 text-xs font-medium text-[#46382F]"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-[#80654F] px-5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存美食日记'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
