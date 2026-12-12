import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  ShieldCheck,
  ShoppingCart,
  Thermometer,
  Wifi,
} from 'lucide-react';
import {compareRecipeWithPantry} from '../../services/unitConverter';
import type {PantryItem, Recipe} from '../../types/models';

interface CookingPrepViewProps {
  recipe: Recipe;
  pantryItems: PantryItem[];
  onBack: () => void;
  onAddMissingToShopping: (comp: ReturnType<typeof compareRecipeWithPantry>) => Promise<void>;
  onLaunchCookingMode: (allowExternalLinksInFocus: boolean) => void;
}

export const CookingPrepView: React.FC<CookingPrepViewProps> = ({
  recipe,
  pantryItems,
  onBack,
  onAddMissingToShopping,
  onLaunchCookingMode,
}) => {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [allowExternalLinksInFocus, setAllowExternalLinksInFocus] = useState(false);

  const pantryComparison = useMemo(
    () => compareRecipeWithPantry(recipe, pantryItems),
    [recipe, pantryItems],
  );

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const checkAll = () => {
    setCheckedIds(new Set(recipe.ingredients.map((i) => i.id)));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
        >
          <ArrowLeft className="h-4 w-4 text-[#80654F]" />
          <span>返回食谱</span>
        </button>

        <span className="text-xs font-medium text-[#897B6D]">
          备料台 · Mise en place
        </span>
      </div>

      <div className="paper-card p-5 md:p-6">
        <div className="text-xs font-medium text-[#80654F]">制作前 30 秒准备</div>
        <h1 className="mt-1 font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
          {recipe.title}
        </h1>
        <div className="mt-1.5 text-xs text-[#897B6D]">
          <span>{recipe.versionLabel}</span>
          <span className="mx-1.5">·</span>
          <span className="font-mono-num">
            预计 {recipe.prepMinutes + recipe.cookMinutes} 分钟
          </span>
          {recipe.ovenTempC && (
            <>
              <span className="mx-1.5">·</span>
              <span className="font-mono-num font-semibold text-[#C47861]">
                需预热烤箱至 {recipe.ovenTempC}°C
              </span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 第 1 步：材料称量核对 */}
        <section className="paper-card p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                1. 材料称量与备齐 ({checkedIds.size}/{recipe.ingredients.length})
              </h2>
              <p className="mt-0.5 text-xs text-[#897B6D]">
                提前把所有原料称量摆好，进入制作模式后不必频繁翻找。
              </p>
            </div>
            <button
              type="button"
              onClick={checkAll}
              className="min-h-[36px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
            >
              全部备好
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#E8DED0]">
            {pantryComparison.details.map((d) => {
              const checked = checkedIds.has(d.ingredient.id);
              return (
                <button
                  key={d.ingredient.id}
                  type="button"
                  onClick={() => toggleCheck(d.ingredient.id)}
                  className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2.5 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        checked
                          ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                          : 'border-[#80654F]/45 bg-[#FFFDF8]'
                      }`}
                    >
                      {checked && <Check className="h-4 w-4" strokeWidth={2.2} />}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          checked ? 'text-[#897B6D] line-through' : 'text-[#46382F]'
                        }`}
                      >
                        {d.ingredient.name}
                      </div>
                      {d.status !== 'sufficient' && (
                        <div className="text-[11px] text-[#C47861]">
                          Pantry 库存提示：缺 {d.missingAmount} {d.missingUnit}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-sm font-semibold text-[#46382F]">
                    {d.ingredient.amount} {d.ingredient.unit}
                  </span>
                </button>
              );
            })}
          </div>

          {!pantryComparison.hasAllIngredients && (
            <button
              type="button"
              onClick={() => onAddMissingToShopping(pantryComparison)}
              className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#C47861]/45 bg-[#C47861]/10 px-4 py-2 text-xs font-medium text-[#C47861]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>有 {pantryComparison.missingItems.length} 项缺料，一键加入购物清单</span>
            </button>
          )}
        </section>

        {/* 第 2 步：温控、离线资料与专注护栏 */}
        <section className="space-y-4 lg:col-span-5">
          {recipe.ovenTempC && (
            <div className="paper-card flex items-start gap-3 p-4">
              <Thermometer className="mt-0.5 h-5 w-5 shrink-0 text-[#C47861]" />
              <div>
                <div className="text-sm font-semibold text-[#46382F]">
                  烘焙温控提醒：<span className="font-mono-num">{recipe.ovenTempC}°C</span>
                </div>
                <p className="mt-0.5 text-xs text-[#897B6D]">
                  {recipe.bakeMinutes
                    ? `预计烘烤 ${recipe.bakeMinutes} 分钟，建议现在先开启烤箱预热。`
                    : '请在开始搅拌面糊前提前预热烤箱。'}
                </p>
              </div>
            </div>
          )}

          <div className="paper-card space-y-3 p-4">
            <div className="flex items-start gap-3">
              <Wifi className="mt-0.5 h-5 w-5 shrink-0 text-[#6F7C5E]" />
              <div>
                <div className="text-sm font-semibold text-[#46382F]">
                  离线资料已就绪（{recipe.steps.length} 个完整步骤）
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-[#897B6D]">
                  步骤说明、步骤图与厨房多计时器均可 100% 离线使用，制作期间零推荐流与社交干扰。
                </p>
              </div>
            </div>

            {recipe.sourceUrl && (
              <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                <input
                  type="checkbox"
                  checked={allowExternalLinksInFocus}
                  onChange={(e) => setAllowExternalLinksInFocus(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#80654F]"
                />
                <div className="text-xs leading-relaxed text-[#46382F]">
                  <div className="font-medium">允许在制作期间查看原参考视频链接</div>
                  <div className="text-[11px] text-[#897B6D]">
                    默认关闭外链入口，减少跳去短视频平台刷手机的冲动。
                  </div>
                </div>
              </label>
            )}
          </div>

          <div className="paper-card p-4 text-xs leading-relaxed text-[#897B6D]">
            <div className="flex items-center gap-2 font-semibold text-[#46382F]">
              <ShieldCheck className="h-4 w-4 text-[#80654F]" />
              <span>专注厨房防分心提醒</span>
            </div>
            <p className="mt-1">
              受系统权限约束，App 不会锁死你的手机；但进入制作模式后会自动尝试开启屏幕常亮并进入全屏界面。如需彻底免打扰，建议顺手打开手机系统的「专注 / 勿扰模式」。
            </p>
          </div>

          <button
            type="button"
            onClick={() => onLaunchCookingMode(allowExternalLinksInFocus)}
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#80654F] px-6 py-3.5 text-base font-semibold text-[#FFFDF8] shadow-sm hover:bg-[#6E5643]"
          >
            <Flame className="h-5 w-5" />
            <span>开启专注制作模式</span>
          </button>
        </section>
      </div>
    </div>
  );
};
