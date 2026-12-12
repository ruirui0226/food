import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  FlaskConical,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {saveImageMedia} from '../../services/mediaStorage';
import {
  PANTRY_CATEGORIES,
  UNIT_TYPES,
  type DifficultyLevel,
  type Inspiration,
  type OccasionTag,
  type PantryCategory,
  type Recipe,
  type RecipeIngredient,
  type RecipeStep,
  type UnitType,
} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {useToast} from '../layout/ToastContext';

export type RecipeEditorMode = 'create' | 'edit' | 'derive';

interface RecipeLabEditorSheetProps {
  open: boolean;
  mode: RecipeEditorMode;
  baseRecipe: Recipe | null;
  fromInspiration?: Inspiration | null;
  onClose: () => void;
  onSave: (recipe: Recipe, linkedInspirationId?: string) => Promise<void>;
}

const RECIPE_CATEGORIES = ['烘焙甜品', '咖啡饮品', '家常料理', '早午餐', '轻食沙拉', '节日菜单', '其他'];

const OCCASION_OPTIONS: Array<{id: OccasionTag; label: string}> = [
  {id: 'none', label: '日常无特定'},
  {id: 'spring', label: '春季时令'},
  {id: 'summer', label: '夏季清凉'},
  {id: 'autumn', label: '秋季丰收'},
  {id: 'winter', label: '冬季暖食'},
  {id: 'christmas', label: '圣诞节'},
  {id: 'birthday', label: '生日'},
  {id: 'anniversary', label: '纪念日'},
  {id: 'special_menu', label: '特殊菜单'},
];

function createEmptyIngredient(): RecipeIngredient {
  return {
    id: `ing_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    amount: 50,
    unit: 'g',
    pantryCategory: '其他',
    isOptional: false,
  };
}

function createEmptyStep(stepOrder: number): RecipeStep {
  return {
    id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    stepOrder,
    instruction: '',
  };
}

export const RecipeLabEditorSheet: React.FC<RecipeLabEditorSheetProps> = ({
  open,
  mode,
  baseRecipe,
  fromInspiration,
  onClose,
  onSave,
}) => {
  const {showToast} = useToast();
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const stepImageInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingStepIdForPhoto, setPendingStepIdForPhoto] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [coverMediaId, setCoverMediaId] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState('烘焙甜品');
  const [flavorTagsText, setFlavorTagsText] = useState('');
  const [spiceLevel, setSpiceLevel] = useState<0 | 1 | 2 | 3>(0);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('easy');
  const [prepMinutes, setPrepMinutes] = useState('15');
  const [cookMinutes, setCookMinutes] = useState('25');
  const [ovenTempC, setOvenTempC] = useState('');
  const [bakeMinutes, setBakeMinutes] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [plannedDate, setPlannedDate] = useState('');
  const [occasionTag, setOccasionTag] = useState<OccasionTag>('none');
  const [versionLabel, setVersionLabel] = useState('原版配方');
  const [modificationSummary, setModificationSummary] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([createEmptyIngredient()]);
  const [steps, setSteps] = useState<RecipeStep[]>([createEmptyStep(1)]);

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (baseRecipe && (mode === 'edit' || mode === 'derive')) {
      setTitle(baseRecipe.title);
      setCoverMediaId(baseRecipe.coverMediaId);
      setCategory(baseRecipe.category);
      setFlavorTagsText(baseRecipe.flavorTags.join('、'));
      setSpiceLevel(baseRecipe.spiceLevel);
      setDifficulty(baseRecipe.difficulty);
      setPrepMinutes(String(baseRecipe.prepMinutes));
      setCookMinutes(String(baseRecipe.cookMinutes));
      setOvenTempC(baseRecipe.ovenTempC ? String(baseRecipe.ovenTempC) : '');
      setBakeMinutes(baseRecipe.bakeMinutes ? String(baseRecipe.bakeMinutes) : '');
      setSourceUrl(baseRecipe.sourceUrl ?? '');
      setPlannedDate(baseRecipe.plannedDate ?? '');
      setOccasionTag(baseRecipe.occasionTag);
      setVersionLabel(
        mode === 'derive' ? `${baseRecipe.versionLabel} · 个人改版` : baseRecipe.versionLabel,
      );
      setModificationSummary(
        mode === 'derive' ? '' : baseRecipe.modificationSummary ?? '',
      );
      setPersonalNotes(baseRecipe.personalNotes);
      setIngredients(
        baseRecipe.ingredients.length > 0
          ? baseRecipe.ingredients.map((i) => ({...i}))
          : [createEmptyIngredient()],
      );
      setSteps(
        baseRecipe.steps.length > 0
          ? baseRecipe.steps.map((s) => ({...s}))
          : [createEmptyStep(1)],
      );
    } else if (fromInspiration) {
      setTitle(fromInspiration.title);
      setCoverMediaId(fromInspiration.coverMediaId);
      setCategory(fromInspiration.category || '烘焙甜品');
      setFlavorTagsText(fromInspiration.tags.join('、'));
      setSpiceLevel(0);
      setDifficulty(fromInspiration.difficulty);
      setPrepMinutes(String(Math.max(10, Math.round(fromInspiration.estimatedMinutes * 0.4))));
      setCookMinutes(String(Math.max(5, Math.round(fromInspiration.estimatedMinutes * 0.6))));
      setOvenTempC('');
      setBakeMinutes('');
      setSourceUrl(fromInspiration.sourceUrl ?? '');
      setPlannedDate('');
      setOccasionTag('none');
      setVersionLabel('原版整理');
      setModificationSummary('');
      setPersonalNotes(fromInspiration.textNotes || '');
      setIngredients([createEmptyIngredient()]);
      setSteps(
        fromInspiration.textNotes
          ? [{...createEmptyStep(1), instruction: fromInspiration.textNotes}]
          : [createEmptyStep(1)],
      );
    } else {
      setTitle('');
      setCoverMediaId(undefined);
      setCategory('烘焙甜品');
      setFlavorTagsText('');
      setSpiceLevel(0);
      setDifficulty('easy');
      setPrepMinutes('15');
      setCookMinutes('25');
      setOvenTempC('');
      setBakeMinutes('');
      setSourceUrl('');
      setPlannedDate('');
      setOccasionTag('none');
      setVersionLabel('原版配方');
      setModificationSummary('');
      setPersonalNotes('');
      setIngredients([createEmptyIngredient()]);
      setSteps([createEmptyStep(1)]);
    }
  }, [open, mode, baseRecipe, fromInspiration]);

  if (!open) return null;

  const handleScaleIngredients = (factor: number) => {
    setIngredients((prev) =>
      prev.map((ing) => ({
        ...ing,
        amount: Math.max(0.1, Math.round(ing.amount * factor * 10) / 10),
      })),
    );
    showToast(`已将全部材料用量按 ×${factor} 缩放。`, 'info');
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const asset = await saveImageMedia(file);
      setCoverMediaId(asset.id);
      showToast('封面照片已存入本地。');
    } catch {
      showToast('封面上传失败', 'error');
    }
  };

  const handleUploadStepPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetStepId = pendingStepIdForPhoto;
    setPendingStepIdForPhoto(null);
    if (!file || !targetStepId) return;
    try {
      const asset = await saveImageMedia(file);
      setSteps((prev) =>
        prev.map((s) => (s.id === targetStepId ? {...s, stepMediaId: asset.id} : s)),
      );
      showToast('步骤图已保存。');
    } catch {
      showToast('步骤图上传失败', 'error');
    }
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy.map((s, idx) => ({...s, stepOrder: idx + 1}));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('请输入食谱名称。');
      return;
    }

    const cleanIngredients = ingredients
      .filter((i) => i.name.trim().length > 0)
      .map((i) => ({...i, name: i.name.trim(), amount: Math.max(0.1, Number(i.amount) || 1)}));

    if (cleanIngredients.length === 0) {
      setFormError('请至少填写 1 项所需材料。');
      return;
    }

    const cleanSteps = steps
      .filter((s) => s.instruction.trim().length > 0)
      .map((s, idx) => ({...s, stepOrder: idx + 1, instruction: s.instruction.trim()}));

    if (cleanSteps.length === 0) {
      setFormError('请至少填写 1 个制作步骤。');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const now = new Date().toISOString();
      const rootParentId =
        mode === 'derive' && baseRecipe
          ? baseRecipe.parentRecipeId || baseRecipe.id
          : mode === 'edit'
            ? baseRecipe?.parentRecipeId
            : undefined;

      const recipe: Recipe = {
        id:
          mode === 'edit' && baseRecipe
            ? baseRecipe.id
            : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmedTitle,
        coverMediaId,
        category,
        flavorTags: flavorTagsText
          .split(/[,，、\s]+/)
          .map((t) => t.trim())
          .filter(Boolean),
        spiceLevel,
        difficulty,
        prepMinutes: Math.max(0, Number(prepMinutes) || 0),
        cookMinutes: Math.max(1, Number(cookMinutes) || 10),
        ovenTempC: ovenTempC ? Number(ovenTempC) : undefined,
        bakeMinutes: bakeMinutes ? Number(bakeMinutes) : undefined,
        sourceUrl: sourceUrl.trim() || undefined,
        personalNotes: personalNotes.trim(),
        plannedDate: plannedDate || undefined,
        occasionTag,
        parentRecipeId: rootParentId,
        versionLabel: versionLabel.trim() || '原版配方',
        modificationSummary: modificationSummary.trim() || undefined,
        ingredients: cleanIngredients,
        steps: cleanSteps,
        isOfflineReady: true,
        createdAt: mode === 'edit' && baseRecipe ? baseRecipe.createdAt : now,
        updatedAt: now,
        syncVersion: mode === 'edit' && baseRecipe ? baseRecipe.syncVersion + 1 : 1,
      };

      await onSave(recipe, fromInspiration?.id);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存食谱失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="私人配方实验室编辑"
    >
      <div className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E8DED0] md:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-[#E8DED0] pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#80654F]">
              <FlaskConical className="h-4 w-4" />
              <span>
                {mode === 'derive'
                  ? `私人配方实验室 · 派生自「${baseRecipe?.versionLabel ?? '原版'}」`
                  : mode === 'edit'
                    ? '编辑私人食谱'
                    : fromInspiration
                      ? `从灵感「${fromInspiration.title}」整理为食谱`
                      : '编写新私人食谱'}
              </span>
            </div>
            <h2 className="mt-1 font-serif-display text-xl font-semibold text-[#46382F]">
              {mode === 'derive' ? '创建个人改良配方版本' : title || '食谱工作台'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-6">
          {formError && (
            <div className="rounded-xl border border-[#C47861]/45 bg-[#C47861]/10 px-3.5 py-2.5 text-xs font-medium text-[#C47861]">
              {formError}
            </div>
          )}

          {mode === 'derive' && baseRecipe && (
            <div className="rounded-2xl border border-[#E8DED0] bg-[#F7F2E9] p-4 text-xs text-[#46382F]">
              <div className="font-semibold text-[#80654F]">原配方参考对照</div>
              <div className="mt-1 text-[#897B6D]">
                原版：{baseRecipe.versionLabel} · 耗时 {baseRecipe.prepMinutes + baseRecipe.cookMinutes} 分钟
                {baseRecipe.ovenTempC ? ` · ${baseRecipe.ovenTempC}°C` : ''} · 材料{' '}
                {baseRecipe.ingredients.map((i) => `${i.name}${i.amount}${i.unit}`).join('，')}
              </div>
            </div>
          )}

          {/* 基础信息 + 封面 */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="space-y-3 md:col-span-4">
              {coverMediaId ? (
                <div className="space-y-2">
                  <MediaImage mediaId={coverMediaId} alt={title || '食谱封面'} />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="min-h-[38px] w-full rounded-xl border border-[#E8DED0] bg-[#F7F2E9] text-xs font-medium text-[#46382F]"
                  >
                    更换封面照片
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#80654F]/45 bg-[#F7F2E9] p-4 text-center hover:bg-[#EFE8DC]/60"
                >
                  <ImagePlus className="h-6 w-6 text-[#80654F]" />
                  <span className="text-xs font-medium text-[#46382F]">上传食谱封面图</span>
                </button>
              )}
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadCover}
                className="hidden"
              />
            </div>

            <div className="space-y-3 md:col-span-8">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rec-title" className="mb-1 block text-xs text-[#897B6D]">
                    食谱名称 *
                  </label>
                  <input
                    id="rec-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：抹茶乳酪巴斯克"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
                  />
                </div>
                <div>
                  <label htmlFor="rec-version" className="mb-1 block text-xs text-[#897B6D]">
                    配方版本名称
                  </label>
                  <input
                    id="rec-version"
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="原版 / 减糖20%版"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
                  />
                </div>
              </div>

              {(mode === 'derive' || baseRecipe?.parentRecipeId) && (
                <div>
                  <label htmlFor="rec-mod-summary" className="mb-1 block text-xs text-[#897B6D]">
                    本次调整说明（如：减糖 15g、换用全麦粉、温度调低 10°C）
                  </label>
                  <input
                    id="rec-mod-summary"
                    type="text"
                    value={modificationSummary}
                    onChange={(e) => setModificationSummary(e.target.value)}
                    placeholder="记下改动的理由与参数，方便下次对比"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <label htmlFor="rec-cat" className="mb-1 block text-xs text-[#897B6D]">
                    分类
                  </label>
                  <select
                    id="rec-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  >
                    {RECIPE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-diff" className="mb-1 block text-xs text-[#897B6D]">
                    难度
                  </label>
                  <select
                    id="rec-diff"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  >
                    <option value="easy">简单</option>
                    <option value="medium">中等</option>
                    <option value="hard">进阶</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-prep" className="mb-1 block text-xs text-[#897B6D]">
                    备料(分)
                  </label>
                  <input
                    id="rec-prep"
                    type="number"
                    min={0}
                    value={prepMinutes}
                    onChange={(e) => setPrepMinutes(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>

                <div>
                  <label htmlFor="rec-cook" className="mb-1 block text-xs text-[#897B6D]">
                    制作(分)
                  </label>
                  <input
                    id="rec-cook"
                    type="number"
                    min={1}
                    value={cookMinutes}
                    onChange={(e) => setCookMinutes(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div>
                  <label htmlFor="rec-temp" className="mb-1 block text-xs text-[#897B6D]">
                    温度(°C 选填)
                  </label>
                  <input
                    id="rec-temp"
                    type="number"
                    value={ovenTempC}
                    onChange={(e) => setOvenTempC(e.target.value)}
                    placeholder="195"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>

                <div>
                  <label htmlFor="rec-bake" className="mb-1 block text-xs text-[#897B6D]">
                    烘焙(分 选填)
                  </label>
                  <input
                    id="rec-bake"
                    type="number"
                    value={bakeMinutes}
                    onChange={(e) => setBakeMinutes(e.target.value)}
                    placeholder="25"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>

                <div>
                  <label htmlFor="rec-occasion" className="mb-1 block text-xs text-[#897B6D]">
                    季节与特殊日子
                  </label>
                  <select
                    id="rec-occasion"
                    value={occasionTag}
                    onChange={(e) => setOccasionTag(e.target.value as OccasionTag)}
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  >
                    {OCCASION_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rec-plan" className="mb-1 block text-xs text-[#897B6D]">
                    计划制作日期
                  </label>
                  <input
                    id="rec-plan"
                    type="date"
                    value={plannedDate}
                    onChange={(e) => setPlannedDate(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rec-flavors" className="mb-1 block text-xs text-[#897B6D]">
                    口味标签（逗号分隔）
                  </label>
                  <input
                    id="rec-flavors"
                    type="text"
                    value={flavorTagsText}
                    onChange={(e) => setFlavorTagsText(e.target.value)}
                    placeholder="绵密、微苦、低糖"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-[#897B6D]">辣度指数</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([0, 1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpiceLevel(lvl)}
                        className={`min-h-[44px] rounded-xl border text-xs font-medium ${
                          spiceLevel === lvl
                            ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                            : 'border-[#E8DED0] bg-[#F7F2E9] text-[#46382F]'
                        }`}
                      >
                        {lvl === 0 ? '无辣' : lvl === 1 ? '微辣' : lvl === 2 ? '中辣' : '重辣'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 材料明细与比例缩放 */}
          <div className="space-y-3 border-t border-[#E8DED0] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#46382F]">所需材料与用量</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#897B6D]">比例缩放：</span>
                {[0.5, 1.5, 2].map((factor) => (
                  <button
                    key={factor}
                    type="button"
                    onClick={() => handleScaleIngredients(factor)}
                    className="font-mono-num min-h-[34px] rounded-lg border border-[#E8DED0] bg-[#F7F2E9] px-2.5 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
                  >
                    ×{factor}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {ingredients.map((ing, idx) => (
                <div
                  key={ing.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/60 p-2.5"
                >
                  <input
                    type="text"
                    value={ing.name}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item, i) => (i === idx ? {...item, name: e.target.value} : item)),
                      )
                    }
                    placeholder="材料名（如：低筋面粉）"
                    className="col-span-12 min-h-[40px] rounded-lg border border-[#E8DED0] bg-[#FFFDF8] px-3 text-sm text-[#46382F] sm:col-span-4"
                  />
                  <input
                    type="number"
                    step="any"
                    min={0.1}
                    value={ing.amount}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item, i) =>
                          i === idx ? {...item, amount: Number(e.target.value) || 0} : item,
                        ),
                      )
                    }
                    className="font-mono-num col-span-4 min-h-[40px] rounded-lg border border-[#E8DED0] bg-[#FFFDF8] px-2.5 text-sm text-[#46382F] sm:col-span-2"
                  />
                  <select
                    value={ing.unit}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item, i) =>
                          i === idx ? {...item, unit: e.target.value as UnitType} : item,
                        ),
                      )
                    }
                    className="col-span-4 min-h-[40px] rounded-lg border border-[#E8DED0] bg-[#FFFDF8] px-2 text-xs text-[#46382F] sm:col-span-2"
                  >
                    {UNIT_TYPES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ing.pantryCategory}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {...item, pantryCategory: e.target.value as PantryCategory}
                            : item,
                        ),
                      )
                    }
                    className="col-span-4 min-h-[40px] rounded-lg border border-[#E8DED0] bg-[#FFFDF8] px-2 text-xs text-[#46382F] sm:col-span-3"
                  >
                    {PANTRY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev,
                      )
                    }
                    aria-label="移除材料"
                    className="col-span-12 flex min-h-[38px] items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#C47861] sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIngredients((prev) => [...prev, createEmptyIngredient()])}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
            >
              <Plus className="h-4 w-4 text-[#80654F]" />
              <span>添加一项材料</span>
            </button>
          </div>

          {/* 制作步骤与计时器绑定 */}
          <div className="space-y-3 border-t border-[#E8DED0] pt-4">
            <div className="text-sm font-semibold text-[#46382F]">分步说明与定时设置</div>
            <input
              ref={stepImageInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadStepPhoto}
              className="hidden"
            />

            <div className="space-y-3">
              {steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="space-y-2.5 rounded-2xl border border-[#E8DED0] bg-[#F7F2E9]/60 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[#80654F]">
                      步骤 {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        aria-label="上移步骤"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] disabled:opacity-35"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === steps.length - 1}
                        aria-label="下移步骤"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] disabled:opacity-35"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSteps((prev) =>
                            prev.length > 1
                              ? prev
                                  .filter((_, i) => i !== idx)
                                  .map((s, order) => ({...s, stepOrder: order + 1}))
                              : prev,
                          )
                        }
                        aria-label="删除步骤"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#C47861]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={step.instruction}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s, i) => (i === idx ? {...s, instruction: e.target.value} : s)),
                      )
                    }
                    placeholder="清晰描述这一步的操作要点..."
                    className="w-full rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 py-2 text-sm text-[#46382F]"
                  />

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="number"
                      min={0}
                      placeholder="计时分钟（选填）"
                      value={step.timerSeconds ? Math.round(step.timerSeconds / 60) : ''}
                      onChange={(e) => {
                        const mins = Number(e.target.value);
                        setSteps((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? {
                                  ...s,
                                  timerSeconds: mins > 0 ? Math.round(mins * 60) : undefined,
                                }
                              : s,
                          ),
                        );
                      }}
                      className="font-mono-num min-h-[40px] rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs text-[#46382F]"
                    />
                    <input
                      type="text"
                      placeholder="计时器标签（如：面团醒发）"
                      value={step.timerLabel ?? ''}
                      onChange={(e) =>
                        setSteps((prev) =>
                          prev.map((s, i) => (i === idx ? {...s, timerLabel: e.target.value} : s)),
                        )
                      }
                      className="min-h-[40px] rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs text-[#46382F]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPendingStepIdForPhoto(step.id);
                        stepImageInputRef.current?.click();
                      }}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs font-medium text-[#46382F]"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#80654F]" />
                      <span>{step.stepMediaId ? '已附步骤图（点击更换）' : '上传步骤图'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSteps((prev) => [...prev, createEmptyStep(prev.length + 1)])}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
            >
              <Plus className="h-4 w-4 text-[#80654F]" />
              <span>添加下一步</span>
            </button>
          </div>

          {/* 教程链接与个人备注 */}
          <div className="grid grid-cols-1 gap-3 border-t border-[#E8DED0] pt-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rec-source-url" className="mb-1 block text-xs text-[#897B6D]">
                原视频 / 图文教程链接（选填）
              </label>
              <input
                id="rec-source-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
              />
            </div>
            <div>
              <label htmlFor="rec-notes" className="mb-1 block text-xs text-[#897B6D]">
                个人经验备注
              </label>
              <input
                id="rec-notes"
                type="text"
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                placeholder="模具尺寸、风味搭配建议..."
                className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E8DED0] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-5 py-2 text-sm font-medium text-[#46382F]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#80654F] px-6 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
            >
              {saving ? '保存中...' : mode === 'derive' ? '保存新配方版本' : '保存食谱'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
