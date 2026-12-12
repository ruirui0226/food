import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChefHat,
  Clock,
  Edit3,
  ExternalLink,
  FlaskConical,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {compareRecipeWithPantry} from '../../services/unitConverter';
import type {OccasionTag, PantryItem, Recipe} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';

interface RecipeDetailViewProps {
  recipe: Recipe;
  allRecipes: Recipe[];
  pantryItems: PantryItem[];
  onBack: () => void;
  onSelectVersion: (recipe: Recipe) => void;
  onEdit: (recipe: Recipe) => void;
  onDeriveVersion: (recipe: Recipe) => void;
  onDelete: (id: string) => Promise<void>;
  onUpdatePlannedDate: (recipe: Recipe, plannedDate: string) => Promise<void>;
  onAddMissingToShopping: (comparison: ReturnType<typeof compareRecipeWithPantry>) => Promise<void>;
  onStartPrepOrCooking: (recipe: Recipe) => void;
}

const OCCASION_LABELS: Record<OccasionTag, string> = {
  none: '',
  spring: '春季限定',
  summer: '夏日清凉',
  autumn: '秋实风味',
  winter: '冬季暖食',
  christmas: '圣诞节',
  birthday: '生日菜单',
  anniversary: '纪念日',
  special_menu: '特殊菜单',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: '简单上手',
  medium: '中等',
  hard: '进阶挑战',
};

export const RecipeDetailView: React.FC<RecipeDetailViewProps> = ({
  recipe,
  allRecipes,
  pantryItems,
  onBack,
  onSelectVersion,
  onEdit,
  onDeriveVersion,
  onDelete,
  onUpdatePlannedDate,
  onAddMissingToShopping,
  onStartPrepOrCooking,
}) => {
  const [mobileTab, setMobileTab] = useState<'ingredients' | 'steps'>('ingredients');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const familyVersions = useMemo(() => {
    const rootId = recipe.parentRecipeId || recipe.id;
    return allRecipes
      .filter((r) => r.id === rootId || r.parentRecipeId === rootId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [allRecipes, recipe]);

  const pantryComparison = useMemo(
    () => compareRecipeWithPantry(recipe, pantryItems),
    [recipe, pantryItems],
  );

  const occasionText = OCCASION_LABELS[recipe.occasionTag];

  return (
    <div className="space-y-5">
      {/* 顶部返回与工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
        >
          <ArrowLeft className="h-4 w-4 text-[#80654F]" />
          <span>返回食谱库</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDeriveVersion(recipe)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#80654F]/45 bg-[#FFFDF8] px-3.5 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
          >
            <FlaskConical className="h-4 w-4 text-[#80654F]" />
            <span>派生改版配方</span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(recipe)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
          >
            <Edit3 className="h-4 w-4 text-[#80654F]" />
            <span>编辑</span>
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="删除食谱"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8DED0] bg-[#FFFDF8] text-[#897B6D] hover:text-[#C47861]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDelete(recipe.id)}
              className="min-h-[44px] rounded-xl bg-[#C47861] px-3.5 text-xs font-medium text-[#FFFDF8]"
            >
              确认删除
            </button>
          )}
        </div>
      </div>

      {/* 平板端左右分栏 / 手机端纵排 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 左栏：封面、版本实验室切换、制作日期、Pantry 材料对比 */}
        <div className="space-y-4 lg:col-span-5">
          <div className="paper-card p-4 md:p-5">
            <MediaImage
              mediaId={recipe.coverMediaId}
              alt={recipe.title}
              aspectClassName="aspect-[4/3]"
              fallbackTitle={recipe.title}
            />

            <h1 className="mt-4 font-serif-display text-2xl font-semibold text-[#46382F]">
              {recipe.title}
            </h1>

            <div className="mt-1.5 text-xs text-[#897B6D]">
              <span>{recipe.category}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono-num">
                {recipe.prepMinutes + recipe.cookMinutes} 分钟
              </span>
              <span className="mx-1.5">·</span>
              <span>{DIFFICULTY_LABELS[recipe.difficulty]}</span>
              {recipe.ovenTempC && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="font-mono-num">{recipe.ovenTempC}°C</span>
                </>
              )}
              {occasionText && (
                <>
                  <span className="mx-1.5">·</span>
                  <span>{occasionText}</span>
                </>
              )}
            </div>

            {/* 私人配方实验室版本切换器 */}
            {familyVersions.length > 1 && (
              <div className="mt-4 border-t border-[#E8DED0] pt-3">
                <div className="mb-1.5 text-xs font-medium text-[#80654F]">
                  私人配方实验室版本 ({familyVersions.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {familyVersions.map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => onSelectVersion(ver)}
                      className={`min-h-[36px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                        ver.id === recipe.id
                          ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                          : 'border-[#E8DED0] bg-[#F7F2E9] text-[#46382F] hover:bg-[#EFE8DC]'
                      }`}
                    >
                      {ver.versionLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recipe.modificationSummary && (
              <div className="mt-3 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 py-2 text-xs text-[#46382F]">
                <span className="font-semibold text-[#80654F]">改版记录：</span>
                {recipe.modificationSummary}
              </div>
            )}

            {/* 制定制作日期 */}
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E8DED0] pt-3">
              <label
                htmlFor="detail-planned-date"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#897B6D]"
              >
                <Calendar className="h-3.5 w-3.5 text-[#80654F]" />
                <span>制作计划日期</span>
              </label>
              <input
                id="detail-planned-date"
                type="date"
                value={recipe.plannedDate ?? ''}
                onChange={(e) => onUpdatePlannedDate(recipe, e.target.value)}
                className="font-mono-num min-h-[38px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-xs text-[#46382F]"
              />
            </div>

            {recipe.sourceUrl && (
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-[40px] w-full items-center justify-between rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#80654F]"
              >
                <span className="truncate pr-2">原教程链接</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            )}
          </div>

          {/* 手机端材料/步骤分段切换 */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[#E8DED0] bg-[#EFE8DC] p-1 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('ingredients')}
              className={`min-h-[40px] rounded-xl text-xs font-medium ${
                mobileTab === 'ingredients'
                  ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs'
                  : 'text-[#897B6D]'
              }`}
            >
              材料对比 ({pantryComparison.matchedCount}/{pantryComparison.totalRequired})
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('steps')}
              className={`min-h-[40px] rounded-xl text-xs font-medium ${
                mobileTab === 'steps' ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs' : 'text-[#897B6D]'
              }`}
            >
              制作步骤 ({recipe.steps.length})
            </button>
          </div>

          {/* 所需材料与 Pantry 实时缺料比对（平板常驻左栏） */}
          <section
            className={`paper-card p-5 ${mobileTab === 'ingredients' ? 'block' : 'hidden lg:block'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                食材库存对比
              </h2>
              <span
                className={`text-xs font-semibold ${
                  pantryComparison.hasAllIngredients ? 'text-[#6F7C5E]' : 'text-[#C47861]'
                }`}
              >
                {pantryComparison.hasAllIngredients
                  ? '材料已齐备'
                  : `缺 ${pantryComparison.missingItems.length} 项`}
              </span>
            </div>

            <div className="mt-3 divide-y divide-[#E8DED0]">
              {pantryComparison.details.map((d) => (
                <div
                  key={d.ingredient.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        d.status === 'sufficient' ? 'text-[#A8B09A]' : 'text-[#C47861]'
                      }`}
                    />
                    <span className="truncate text-[#46382F]">
                      {d.ingredient.name}
                      {d.ingredient.isOptional ? '（可选）' : ''}
                    </span>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono-num text-xs font-semibold text-[#46382F]">
                      {d.ingredient.amount} {d.ingredient.unit}
                    </div>
                    {d.status !== 'sufficient' && (
                      <div className="font-mono-num text-[11px] text-[#C47861]">
                        缺 {d.missingAmount} {d.missingUnit}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!pantryComparison.hasAllIngredients && (
              <button
                type="button"
                onClick={() => onAddMissingToShopping(pantryComparison)}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#80654F]/40 bg-[#F7F2E9] px-4 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
              >
                <ShoppingCart className="h-4 w-4 text-[#80654F]" />
                <span>一键将缺料加入购物清单</span>
              </button>
            )}
          </section>
        </div>

        {/* 右栏：步骤卡片列表 + 个人手账备注 + 开始制作主操作 */}
        <div
          className={`space-y-4 lg:col-span-7 ${mobileTab === 'steps' ? 'block' : 'hidden lg:block'}`}
        >
          {recipe.personalNotes && (
            <div className="paper-card p-4 text-sm leading-relaxed text-[#46382F]">
              <div className="mb-1 text-xs font-semibold text-[#80654F]">手账心得</div>
              {recipe.personalNotes}
            </div>
          )}

          <div className="space-y-3">
            {recipe.steps.map((step) => (
              <div key={step.id} className="paper-card p-4 md:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#897B6D]">
                      <span className="font-mono-num font-semibold text-[#80654F]">
                        步骤 {step.stepOrder}
                      </span>
                      {step.timerSeconds && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-mono-num text-[#46382F]">
                            <Clock className="h-3.5 w-3.5 text-[#80654F]" />
                            {step.timerLabel ? `${step.timerLabel} ` : ''}
                            {Math.round(step.timerSeconds / 60)} 分钟
                          </span>
                        </>
                      )}
                      {step.tempReminderC && (
                        <>
                          <span>·</span>
                          <span className="font-mono-num font-medium text-[#C47861]">
                            {step.tempReminderC}°C
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-[#46382F] md:text-base">
                      {step.instruction}
                    </p>
                  </div>

                  {step.stepMediaId && (
                    <div className="w-full shrink-0 sm:w-32">
                      <MediaImage
                        mediaId={step.stepMediaId}
                        alt={`步骤 ${step.stepOrder}`}
                        aspectClassName="aspect-[4/3]"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onStartPrepOrCooking(recipe)}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#80654F] px-6 py-3 text-base font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
            >
              <ChefHat className="h-5 w-5" />
              <span>进入制作准备</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
