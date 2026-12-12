import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  ListChecks,
  PackageMinus,
  Sun,
  Thermometer,
  Timer,
  X,
} from 'lucide-react';
import {
  cookSessionsRepo,
  inspirationsRepo,
  pantryRepo,
  settingsRepo,
} from '../../db/repositories';
import {
  useCookingTimers,
  useScreenWakeLock,
} from '../../hooks/useCookingTimers';
import {saveImageMedia} from '../../services/mediaStorage';
import {
  convertFromBaseUnit,
  findMatchingPantryItem,
  normalizeToBaseUnit,
} from '../../services/unitConverter';
import type {
  AppSettings,
  CookSession,
  PantryItem,
  Recipe,
} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {useToast} from '../layout/ToastContext';
import {TimerHubPanel} from './TimerHubPanel';

interface CookingModeViewProps {
  recipe: Recipe;
  pantryItems: PantryItem[];
  allowExternalLinks: boolean;
  onExit: () => void;
  onSessionCompleted: () => void;
}

export const CookingModeView: React.FC<CookingModeViewProps> = ({
  recipe,
  pantryItems,
  allowExternalLinks,
  onExit,
  onSessionCompleted,
}) => {
  const {showToast} = useToast();
  const startedAtRef = useRef<number>(Date.now());
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [wakeEnabled, setWakeEnabled] = useState(true);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<string>>(new Set());

  // 手机端抽屉：计时器 vs 材料/笔记
  const [mobileSheet, setMobileSheet] = useState<'none' | 'timers' | 'ingredients'>('none');
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  // 完成作品快速记录抽屉
  const [finishSheetOpen, setFinishSheetOpen] = useState(false);
  const [finishedPhotoIds, setFinishedPhotoIds] = useState<string[]>([]);
  const [tasteScore, setTasteScore] = useState(5);
  const [appearanceScore, setAppearanceScore] = useState(5);
  const [platingScore, setPlatingScore] = useState(4);
  const [difficultyScore, setDifficultyScore] = useState(3);
  const [satisfactionScore, setSatisfactionScore] = useState(5);
  const [notes, setNotes] = useState('');
  const [issuesEncountered, setIssuesEncountered] = useState('');
  const [nextImprovements, setNextImprovements] = useState('');
  const [deductPantry, setDeductPantry] = useState(true);
  const [savingSession, setSavingSession] = useState(false);

  useEffect(() => {
    settingsRepo.get().then((s) => {
      setSettings(s);
      setWakeEnabled(s.keepScreenAwakeInCooking);
    });
  }, []);

  const {isActive: wakeActive} = useScreenWakeLock(wakeEnabled);

  const {
    timers,
    addTimer,
    toggleTimer,
    resetTimer,
    addExtraMinute,
    removeTimer,
    dismissFinished,
  } = useCookingTimers(
    settings?.timerSoundEnabled ?? true,
    settings?.timerNotificationEnabled ?? false,
  );

  const steps = recipe.steps;
  const currentStep = steps[currentStepIndex] ?? steps[0];
  const totalSteps = steps.length;
  const progressPct = totalSteps > 0 ? Math.round(((currentStepIndex + 1) / totalSteps) * 100) : 100;

  const runningTimerCount = useMemo(
    () => timers.filter((t) => t.isRunning || t.isFinished).length,
    [timers],
  );

  const toggleIngredientCheck = (id: string) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleStartStepTimer = () => {
    if (!currentStep?.timerSeconds) return;
    const label = currentStep.timerLabel || `步骤 ${currentStep.stepOrder} 计时`;
    addTimer(label, currentStep.timerSeconds, true);
    showToast(`已启动「${label}」计时器。`);
  };

  const handleUploadFinishedPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const addedIds: string[] = [];
      for (const file of files) {
        const asset = await saveImageMedia(file);
        addedIds.push(asset.id);
      }
      setFinishedPhotoIds((prev) => [...prev, ...addedIds]);
      showToast(`已保存 ${addedIds.length} 张成品照片。`);
    } catch {
      showToast('照片保存失败', 'error');
    }
  };

  const handleSaveCompletedSession = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSession(true);
    try {
      const elapsedMinutes = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 60000),
      );
      const now = new Date().toISOString();

      const session: CookSession = {
        id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        recipeId: recipe.id,
        recipeTitleSnapshot: recipe.title,
        recipeVersionSnapshot: recipe.versionLabel,
        finishedPhotoIds,
        cookedAt: now,
        actualMinutes: elapsedMinutes,
        usedIngredientsSnapshot: recipe.ingredients.map((i) => ({...i})),
        tasteScore,
        appearanceScore,
        platingScore,
        difficultyScore,
        satisfactionScore,
        notes: notes.trim(),
        issuesEncountered: issuesEncountered.trim(),
        nextImprovements: nextImprovements.trim(),
        occasionTag: recipe.occasionTag,
        createdAt: now,
        updatedAt: now,
      };

      await cookSessionsRepo.save(session);

      if (deductPantry) {
        const workingPantry = pantryItems.map((p) => ({...p}));
        const dirtyIds = new Set<string>();

        for (const ing of recipe.ingredients) {
          const matched = findMatchingPantryItem(ing.name, workingPantry);
          if (!matched || matched.quantity <= 0) continue;
          const usedBase = normalizeToBaseUnit(ing.amount, ing.unit);
          const haveBase = normalizeToBaseUnit(matched.quantity, matched.unit);

          if (
            usedBase.family === haveBase.family &&
            (usedBase.family !== 'count' || ing.unit === matched.unit)
          ) {
            const remBase = Math.max(0, haveBase.baseAmount - usedBase.baseAmount);
            const nextQty = Math.max(0, convertFromBaseUnit(remBase, matched.unit));
            matched.quantity = nextQty;
            matched.needsRestock = nextQty === 0 ? true : matched.needsRestock;
            matched.updatedAt = now;
            dirtyIds.add(matched.id);
          }
        }

        for (const item of workingPantry) {
          if (!dirtyIds.has(item.id)) continue;
          await pantryRepo.save({
            ...item,
            syncVersion: item.syncVersion + 1,
          });
        }
      }

      // 若有关联灵感，顺便同步标记为「已完成」
      const allInspirations = await inspirationsRepo.list();
      const linked = allInspirations.filter(
        (insp) =>
          insp.linkedRecipeId === recipe.id ||
          (recipe.parentRecipeId && insp.linkedRecipeId === recipe.parentRecipeId),
      );
      for (const insp of linked) {
        if (insp.status !== 'done') {
          await inspirationsRepo.save({
            ...insp,
            status: 'done',
            updatedAt: now,
            syncVersion: insp.syncVersion + 1,
          });
        }
      }

      showToast('恭喜完成本次美味制作！已保存到美食日记。');
      onSessionCompleted();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存制作记录失败', 'error');
    } finally {
      setSavingSession(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#F7F2E9] text-[#46382F]"
      role="region"
      aria-label="专注制作模式"
    >
      {/* 顶部极简专注进度条 */}
      <header className="shrink-0 border-b border-[#E8DED0] bg-[#FFFDF8]/95 px-4 pt-safe">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC] whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4 text-[#80654F]" />
            <span>退出制作</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="truncate font-serif-display text-sm font-semibold text-[#46382F] md:text-base">
              {recipe.title}
            </div>
            <div className="font-mono-num text-[11px] text-[#897B6D]">
              步骤 {currentStepIndex + 1} / {totalSteps}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {recipe.ovenTempC && (
              <span className="font-mono-num hidden items-center gap-1 rounded-xl border border-[#C47861]/35 bg-[#C47861]/12 px-2.5 py-1.5 text-xs font-semibold text-[#C47861] sm:inline-flex">
                <Thermometer className="h-3.5 w-3.5" />
                {recipe.ovenTempC}°C
              </span>
            )}
            <button
              type="button"
              onClick={() => setWakeEnabled((v) => !v)}
              title="切换屏幕常亮"
              className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                wakeEnabled && wakeActive
                  ? 'border-[#A8B09A] bg-[#A8B09A]/20 text-[#46382F]'
                  : 'border-[#E8DED0] bg-[#F7F2E9] text-[#897B6D]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {wakeEnabled ? '防息屏' : '常亮关'}
              </span>
            </button>
          </div>
        </div>

        {/* 进度条 */}
        <div className="mx-auto max-w-7xl pb-1">
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
            <div
              className="h-full bg-[#80654F] transition-all"
              style={{width: `${progressPct}%`}}
            />
          </div>
        </div>
      </header>

      {/* 主体：手机单栏大卡片 / 平板双栏工作台 */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-4 pb-28 lg:grid-cols-12 lg:px-8 lg:py-6 lg:pb-8">
        {/* 左栏（7列）：当前步骤大卡片 + 步骤跳转条 + 底部上下步按钮 */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          <div className="space-y-4">
            {/* 步骤快速点选条 */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentStepIndex(idx)}
                  className={`font-mono-num min-h-[38px] min-w-[44px] shrink-0 rounded-xl border px-3 text-xs font-medium transition-colors ${
                    idx === currentStepIndex
                      ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                      : idx < currentStepIndex
                        ? 'border-[#A8B09A]/60 bg-[#A8B09A]/15 text-[#46382F]'
                        : 'border-[#E8DED0] bg-[#FFFDF8] text-[#897B6D]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            {/* 核心步骤卡片 */}
            {currentStep && (
              <div className="paper-card space-y-5 p-5 md:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-sm font-semibold text-[#80654F]">
                    步骤 {currentStep.stepOrder} / {totalSteps}
                  </span>
                  {currentStep.tempReminderC && (
                    <span className="font-mono-num inline-flex items-center gap-1 rounded-xl bg-[#C47861]/15 px-3 py-1 text-xs font-semibold text-[#C47861]">
                      <Thermometer className="h-3.5 w-3.5" />
                      设定 {currentStep.tempReminderC}°C
                    </span>
                  )}
                </div>

                <p className="font-serif-display text-xl leading-relaxed font-medium text-[#46382F] md:text-2xl">
                  {currentStep.instruction}
                </p>

                {currentStep.stepMediaId && (
                  <MediaImage
                    mediaId={currentStep.stepMediaId}
                    alt={`步骤 ${currentStep.stepOrder}`}
                    aspectClassName="aspect-[4/3]"
                  />
                )}

                {currentStep.timerSeconds && (
                  <button
                    type="button"
                    onClick={handleStartStepTimer}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#80654F]/45 bg-[#F7F2E9] px-4 py-2.5 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
                  >
                    <Clock className="h-4 w-4 text-[#80654F]" />
                    <span>
                      启动本步计时：{currentStep.timerLabel || '厨房计时'}（
                      <span className="font-mono-num">
                        {Math.round(currentStep.timerSeconds / 60)} 分钟
                      </span>
                      ）
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 平板端主步进按钮（位于左侧底部） */}
          <div className="hidden grid-cols-2 gap-3 lg:grid">
            <button
              type="button"
              disabled={currentStepIndex === 0}
              onClick={() => setCurrentStepIndex((i) => Math.max(0, i - 1))}
              className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-[#E8DED0] bg-[#FFFDF8] px-5 text-base font-medium text-[#46382F] hover:bg-[#EFE8DC] disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" />
              <span>上一步</span>
            </button>

            {currentStepIndex < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
                className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-[#80654F] px-5 text-base font-semibold text-[#FFFDF8] hover:bg-[#6E5643]"
              >
                <span>下一步</span>
                <ChevronRight className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFinishSheetOpen(true)}
                className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-[#46382F] px-5 text-base font-semibold text-[#FFFDF8]"
              >
                <CheckCircle2 className="h-5 w-5 text-[#A8B09A]" />
                <span>完成本次制作</span>
              </button>
            )}
          </div>
        </div>

        {/* 右栏（5列，平板常驻）：多计时器仪表盘 + 材料核对 + 备忘资料 */}
        <div className="hidden space-y-4 lg:col-span-5 lg:block">
          <div className="paper-card p-5">
            <TimerHubPanel
              timers={timers}
              onAddTimer={addTimer}
              onToggleTimer={toggleTimer}
              onResetTimer={resetTimer}
              onAddMinute={addExtraMinute}
              onRemoveTimer={removeTimer}
              onDismissFinished={dismissFinished}
            />
          </div>

          <div className="paper-card p-5">
            <h3 className="font-serif-display text-base font-semibold text-[#46382F]">
              随手材料用量核对
            </h3>
            <div className="mt-3 divide-y divide-[#E8DED0]">
              {recipe.ingredients.map((ing) => {
                const checked = checkedIngredients.has(ing.id);
                return (
                  <button
                    key={ing.id}
                    type="button"
                    onClick={() => toggleIngredientCheck(ing.id)}
                    className="flex min-h-[42px] w-full items-center justify-between gap-2 py-2 text-left text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          checked
                            ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                            : 'border-[#80654F]/45'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                      <span className={checked ? 'text-[#897B6D] line-through' : 'text-[#46382F]'}>
                        {ing.name}
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#46382F]">
                      {ing.amount} {ing.unit}
                    </span>
                  </button>
                );
              })}
            </div>

            {recipe.personalNotes && (
              <div className="mt-3 border-t border-[#E8DED0] pt-3 text-xs leading-relaxed text-[#897B6D]">
                <span className="font-semibold text-[#80654F]">手账备注：</span>
                {recipe.personalNotes}
              </div>
            )}

            {allowExternalLinks && recipe.sourceUrl && (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-[40px] w-full items-center justify-between rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#80654F]"
              >
                <span>查看原参考教程（外链）</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 手机端底部吸底双栏操作区 */}
      <footer className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E8DED0] bg-[#FFFDF8]/95 px-4 py-2.5 pb-safe backdrop-blur-md lg:hidden">
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileSheet('timers')}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
          >
            <Timer className="h-4 w-4 text-[#80654F]" />
            <span>
              计时器 {runningTimerCount > 0 ? `(${runningTimerCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSheet('ingredients')}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
          >
            <ListChecks className="h-4 w-4 text-[#80654F]" />
            <span>材料与备注</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={currentStepIndex === 0}
            onClick={() => setCurrentStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] text-sm font-medium text-[#46382F] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>上一步</span>
          </button>
          {currentStepIndex < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
              className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] text-sm font-semibold text-[#FFFDF8]"
            >
              <span>下一步</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setFinishSheetOpen(true)}
              className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-xl bg-[#46382F] text-sm font-semibold text-[#FFFDF8]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#A8B09A]" />
              <span>完成本作</span>
            </button>
          )}
        </div>
      </footer>

      {/* 手机端上滑抽屉：计时器 / 材料 */}
      {mobileSheet !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#46382F]/45 lg:hidden">
          <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8">
            <div className="mb-3 flex items-center justify-between border-b border-[#E8DED0] pb-3">
              <span className="font-serif-display text-lg font-semibold text-[#46382F]">
                {mobileSheet === 'timers' ? '多计时器面板' : '材料用量与参考备注'}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet('none')}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#897B6D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {mobileSheet === 'timers' ? (
              <TimerHubPanel
                timers={timers}
                onAddTimer={addTimer}
                onToggleTimer={toggleTimer}
                onResetTimer={resetTimer}
                onAddMinute={addExtraMinute}
                onRemoveTimer={removeTimer}
                onDismissFinished={dismissFinished}
              />
            ) : (
              <div className="space-y-4">
                <div className="divide-y divide-[#E8DED0]">
                  {recipe.ingredients.map((ing) => (
                    <div key={ing.id} className="flex justify-between py-2.5 text-sm">
                      <span>{ing.name}</span>
                      <span className="font-mono-num font-semibold">
                        {ing.amount} {ing.unit}
                      </span>
                    </div>
                  ))}
                </div>
                {recipe.personalNotes && (
                  <div className="rounded-xl bg-[#F7F2E9] p-3 text-xs leading-relaxed">
                    {recipe.personalNotes}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 退出确认弹窗 */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#46382F]/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E8DED0] bg-[#FFFDF8] p-5 shadow-xl">
            <h3 className="font-serif-display text-lg font-semibold text-[#46382F]">
              要退出当前制作吗？
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#897B6D]">
              运行中的计时器会在后台继续保留；如果已经快做好了，也可以直接点击「完成本作」保存记录。
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] text-sm font-medium text-[#46382F]"
              >
                继续制作
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] flex-1 rounded-xl bg-[#C47861] text-sm font-medium text-[#FFFDF8]"
              >
                退出页面
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 完成制作 · 立即保存成品记录弹窗 */}
      {finishSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/50 md:items-center md:p-4">
          <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
            <div className="flex items-center justify-between border-b border-[#E8DED0] pb-3">
              <div>
                <h3 className="font-serif-display text-xl font-semibold text-[#46382F]">
                  出炉啦！记下这一刻
                </h3>
                <p className="mt-0.5 text-xs text-[#897B6D]">
                  保存成品照片、评分与感受，存入你的美食日记。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFinishSheetOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#897B6D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCompletedSession} className="mt-4 space-y-4">
              {/* 成品照片 */}
              <div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUploadFinishedPhoto}
                  className="hidden"
                />
                {finishedPhotoIds.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      {finishedPhotoIds.map((pid) => (
                        <MediaImage
                          key={pid}
                          mediaId={pid}
                          alt="成品照片"
                          aspectClassName="aspect-[4/3]"
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="min-h-[38px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
                    >
                      + 再拍/传一张成品图
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="flex min-h-[96px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#80654F]/45 bg-[#F7F2E9] p-4 text-xs text-[#46382F]"
                  >
                    <Camera className="h-6 w-6 text-[#80654F]" />
                    <span>拍张成品照留念（选填）</span>
                  </button>
                )}
              </div>

              {/* 评分 */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  {label: '味道', val: tasteScore, set: setTasteScore},
                  {label: '外观', val: appearanceScore, set: setAppearanceScore},
                  {label: '摆盘', val: platingScore, set: setPlatingScore},
                  {label: '难度感受', val: difficultyScore, set: setDifficultyScore},
                  {label: '整体满意', val: satisfactionScore, set: setSatisfactionScore},
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-2.5"
                  >
                    <div className="flex justify-between text-xs">
                      <span className="text-[#897B6D]">{metric.label}</span>
                      <span className="font-mono-num font-semibold text-[#46382F]">
                        {metric.val}/5
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={0.5}
                      value={metric.val}
                      onChange={(e) => metric.set(Number(e.target.value))}
                      className="mt-1.5 w-full accent-[#80654F]"
                    />
                  </div>
                ))}
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="个人感受留言：口感、香气如何？"
                className="w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2 text-sm text-[#46382F]"
              />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={issuesEncountered}
                  onChange={(e) => setIssuesEncountered(e.target.value)}
                  placeholder="遇到的问题（选填）"
                  className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
                <input
                  type="text"
                  value={nextImprovements}
                  onChange={(e) => setNextImprovements(e.target.value)}
                  placeholder="下次改进方向（选填）"
                  className="min-h-[42px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
              </div>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3.5 py-2">
                <span className="flex items-center gap-2 text-xs font-medium text-[#46382F]">
                  <PackageMinus className="h-4 w-4 text-[#80654F]" />
                  <span>从「我的食材」自动扣减本次用料</span>
                </span>
                <input
                  type="checkbox"
                  checked={deductPantry}
                  onChange={(e) => setDeductPantry(e.target.checked)}
                  className="h-4 w-4 accent-[#80654F]"
                />
              </label>

              <button
                type="submit"
                disabled={savingSession}
                className="min-h-[48px] w-full rounded-xl bg-[#80654F] text-sm font-semibold text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
              >
                {savingSession ? '保存中...' : '保存到美食日记'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
