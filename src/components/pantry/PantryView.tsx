import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  ChefHat,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  UtensilsCrossed,
} from 'lucide-react';
import {
  pantryRepo,
  recipesRepo,
  shoppingListRepo,
} from '../../db/repositories';
import {
  convertFromBaseUnit,
  findMatchingPantryItem,
  getDaysUntilExpiry,
  getUnitStep,
  normalizeToBaseUnit,
  recommendRecipesFromPantry,
} from '../../services/unitConverter';
import {
  PANTRY_CATEGORIES,
  type MainTab,
  type PantryCategory,
  type PantryItem,
  type Recipe,
  type ShoppingListItem,
} from '../../types/models';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';
import {PantryItemSheet} from './PantryItemSheet';
import {ShoppingListPanel} from './ShoppingListPanel';

type PantrySubTab = 'inventory' | 'expiring' | 'shopping' | 'cookable';

interface PantryViewProps {
  refreshToken: number;
  onDataChanged: () => void;
  onNavigateTab: (tab: MainTab) => void;
  onOpenRecipe?: (recipeId: string) => void;
}

export const PantryView: React.FC<PantryViewProps> = ({
  refreshToken,
  onDataChanged,
  onNavigateTab,
  onOpenRecipe,
}) => {
  const {showToast} = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);

  const [subTab, setSubTab] = useState<PantrySubTab>('inventory');
  const [selectedCategory, setSelectedCategory] = useState<'全部' | PantryCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);

  const loadPantryData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pan, shop, rec] = await Promise.all([
        pantryRepo.list(),
        shoppingListRepo.list(),
        recipesRepo.list(),
      ]);
      setPantryItems(pan);
      setShoppingItems(shop);
      setRecipes(rec);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取食材库数据失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPantryData();
  }, [loadPantryData, refreshToken]);

  const expiringItems = useMemo(() => {
    return pantryItems
      .filter((item) => {
        const days = getDaysUntilExpiry(item.expiryDate);
        return days !== null && days <= 3;
      })
      .sort((a, b) => {
        const da = getDaysUntilExpiry(a.expiryDate) ?? 999;
        const db = getDaysUntilExpiry(b.expiryDate) ?? 999;
        return da - db;
      });
  }, [pantryItems]);

  const categoryCounts = useMemo(() => {
    const map = new Map<PantryCategory, number>();
    for (const c of PANTRY_CATEGORIES) map.set(c, 0);
    for (const item of pantryItems) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [pantryItems]);

  const filteredInventory = useMemo(() => {
    const base = subTab === 'expiring' ? expiringItems : pantryItems;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((item) => {
      if (subTab === 'inventory' && selectedCategory !== '全部' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q)
      );
    });
  }, [pantryItems, expiringItems, subTab, selectedCategory, searchQuery]);

  const cookableRecommendations = useMemo(() => {
    return recommendRecipesFromPantry(recipes, pantryItems);
  }, [recipes, pantryItems]);

  const handleStepQuantity = async (item: PantryItem, direction: 1 | -1) => {
    const step = getUnitStep(item.unit);
    const nextQty = Math.max(0, Math.round((item.quantity + direction * step) * 100) / 100);
    const updated: PantryItem = {
      ...item,
      quantity: nextQty,
      needsRestock: nextQty === 0 ? true : item.needsRestock,
      updatedAt: new Date().toISOString(),
      syncVersion: item.syncVersion + 1,
    };
    try {
      await pantryRepo.save(updated);
      setPantryItems((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
      onDataChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新库存失败', 'error');
    }
  };

  const handleToggleRestock = async (item: PantryItem) => {
    const updated: PantryItem = {
      ...item,
      needsRestock: !item.needsRestock,
      updatedAt: new Date().toISOString(),
      syncVersion: item.syncVersion + 1,
    };
    try {
      await pantryRepo.save(updated);
      setPantryItems((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
      onDataChanged();
      showToast(updated.needsRestock ? `已标记「${item.name}」需补货` : `已取消「${item.name}」补货标记`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新补货标记失败', 'error');
    }
  };

  const handleSaveItem = async (item: PantryItem) => {
    await pantryRepo.save(item);
    await loadPantryData();
    onDataChanged();
    showToast(`已保存食材「${item.name}」。`);
  };

  const handleDeleteItem = async (id: string) => {
    await pantryRepo.remove(id);
    await loadPantryData();
    onDataChanged();
    showToast('已从食材库移除。', 'info');
  };

  const handleAddManualShopping = async (
    draft: Omit<ShoppingListItem, 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    const now = new Date().toISOString();
    const newItem: ShoppingListItem = {
      ...draft,
      id: `shop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    await shoppingListRepo.save(newItem);
    await loadPantryData();
    showToast(`已加入购物清单 · ${draft.name}`);
  };

  const handleToggleShoppingChecked = async (item: ShoppingListItem) => {
    const updated: ShoppingListItem = {
      ...item,
      checked: !item.checked,
      updatedAt: new Date().toISOString(),
    };
    await shoppingListRepo.save(updated);
    setShoppingItems((prev) =>
      prev
        .map((s) => (s.id === item.id ? updated : s))
        .sort((a, b) => Number(a.checked) - Number(b.checked)),
    );
  };

  const handleRemoveShoppingItem = async (id: string) => {
    await shoppingListRepo.remove(id);
    setShoppingItems((prev) => prev.filter((s) => s.id !== id));
    showToast('已从购物清单移除。', 'info');
  };

  const handleSyncRestockFromPantry = async (): Promise<number> => {
    const candidates = pantryItems.filter((p) => p.needsRestock || p.quantity <= 0);
    const existingNames = new Set(shoppingItems.map((s) => s.name.trim().toLowerCase()));
    let added = 0;
    const now = new Date().toISOString();

    for (const p of candidates) {
      if (existingNames.has(p.name.trim().toLowerCase())) continue;
      const item: ShoppingListItem = {
        id: `shop_restock_${p.id}_${Date.now()}`,
        name: p.name,
        category: p.category,
        amount: getUnitStep(p.unit) * 4,
        unit: p.unit,
        sourceType: 'pantry_restock',
        sourceRefId: p.id,
        sourceLabel: '来自库存补货',
        checked: false,
        createdAt: now,
        updatedAt: now,
      };
      await shoppingListRepo.save(item);
      added += 1;
    }

    await loadPantryData();
    showToast(
      added > 0 ? `已将 ${added} 项需补货食材加入购物清单。` : '所需补货食材已在购物清单中。',
      added > 0 ? 'success' : 'info',
    );
    return added;
  };

  const handleMoveCheckedToPantry = async (): Promise<number> => {
    const checked = shoppingItems.filter((s) => s.checked);
    if (checked.length === 0) return 0;

    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    for (const item of checked) {
      const matched = findMatchingPantryItem(item.name, pantryItems);
      if (matched) {
        const addBase = normalizeToBaseUnit(item.amount, item.unit);
        const curBase = normalizeToBaseUnit(matched.quantity, matched.unit);
        let nextQty = matched.quantity + item.amount;
        if (
          addBase.family === curBase.family &&
          (addBase.family !== 'count' || item.unit === matched.unit)
        ) {
          nextQty = convertFromBaseUnit(curBase.baseAmount + addBase.baseAmount, matched.unit);
        }
        await pantryRepo.save({
          ...matched,
          quantity: nextQty,
          purchaseDate: today,
          needsRestock: false,
          updatedAt: now,
          syncVersion: matched.syncVersion + 1,
        });
      } else {
        await pantryRepo.save({
          id: `pantry_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: item.name,
          category: item.category,
          quantity: item.amount,
          unit: item.unit,
          purchaseDate: today,
          storageMethod: '常温',
          needsRestock: false,
          notes: '从购物清单采购入库',
          updatedAt: now,
          syncVersion: 1,
        });
      }
      await shoppingListRepo.remove(item.id);
    }

    await loadPantryData();
    onDataChanged();
    showToast(`已将 ${checked.length} 项已购食材入库 Pantry。`);
    return checked.length;
  };

  const handleClearCheckedShopping = async () => {
    const checked = shoppingItems.filter((s) => s.checked);
    for (const c of checked) {
      await shoppingListRepo.remove(c.id);
    }
    await loadPantryData();
    showToast('已清除已勾选条目。', 'info');
  };

  const handleAddRecipeMissingToShopping = async (recipeComp: ReturnType<typeof recommendRecipesFromPantry>[number]) => {
    if (recipeComp.missingItems.length === 0) return;
    const now = new Date().toISOString();
    const existingNames = new Set(shoppingItems.map((s) => s.name.trim().toLowerCase()));
    let added = 0;

    for (const m of recipeComp.missingItems) {
      if (existingNames.has(m.ingredient.name.trim().toLowerCase())) continue;
      await shoppingListRepo.save({
        id: `shop_rec_${recipeComp.recipe.id}_${m.ingredient.id}_${Date.now()}`,
        name: m.ingredient.name,
        category: m.ingredient.pantryCategory,
        amount: m.missingAmount,
        unit: m.missingUnit,
        sourceType: 'recipe_shortage',
        sourceRefId: recipeComp.recipe.id,
        sourceLabel: `缺料 · ${recipeComp.recipe.title}`,
        checked: false,
        createdAt: now,
        updatedAt: now,
      });
      added += 1;
    }
    await loadPantryData();
    showToast(
      added > 0
        ? `已将 ${added} 项缺料加入购物清单。`
        : '这些缺料已经在购物清单里了。',
      added > 0 ? 'success' : 'info',
    );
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
    return <ErrorBanner message={error} onRetry={loadPantryData} />;
  }

  const renderExpiryLabel = (item: PantryItem) => {
    const days = getDaysUntilExpiry(item.expiryDate);
    if (days === null) {
      return (
        <span className="text-xs font-medium text-[#6F7C5E]">
          {item.quantity > 0 ? '库存充足' : '库存用尽'}
        </span>
      );
    }
    if (days < 0) {
      return (
        <span className="text-xs font-semibold text-[#C47861]">
          已过期 {Math.abs(days)} 天
        </span>
      );
    }
    if (days === 0) {
      return <span className="text-xs font-semibold text-[#C47861]">今天到期</span>;
    }
    if (days <= 3) {
      return <span className="text-xs font-semibold text-[#C47861]">{days} 天后到期</span>;
    }
    return <span className="text-xs font-medium text-[#6F7C5E]">新鲜 · 剩 {days} 天</span>;
  };

  return (
    <div className="space-y-5">
      {/* 顶部标题与操作 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            我的食材库
          </h1>
          <div className="mt-1 text-xs text-[#897B6D]">
            <span>共 <strong className="font-mono-num text-[#46382F]">{pantryItems.length}</strong> 种食材</span>
            <span className="mx-1.5">·</span>
            <span className={expiringItems.length > 0 ? 'font-medium text-[#C47861]' : ''}>
              {expiringItems.length} 项临期/过期
            </span>
            <span className="mx-1.5">·</span>
            <span>待购 {shoppingItems.filter((s) => !s.checked).length} 项</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setSheetOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>添加食材</span>
        </button>
      </div>

      {/* 顶部四段切换栏 */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[#E8DED0] bg-[#EFE8DC] p-1 sm:grid-cols-4">
        {[
          {id: 'inventory' as const, label: '库存清单'},
          {id: 'expiring' as const, label: `临期提醒 (${expiringItems.length})`},
          {id: 'shopping' as const, label: `购物清单 (${shoppingItems.filter((s) => !s.checked).length})`},
          {id: 'cookable' as const, label: '现有食材可做'},
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs'
                : 'text-[#897B6D] hover:text-[#46382F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 子视图 3：购物清单 */}
      {subTab === 'shopping' ? (
        <ShoppingListPanel
          items={shoppingItems}
          pantryItems={pantryItems}
          onAddManual={handleAddManualShopping}
          onToggleChecked={handleToggleShoppingChecked}
          onRemoveItem={handleRemoveShoppingItem}
          onSyncRestockFromPantry={handleSyncRestockFromPantry}
          onMoveCheckedToPantry={handleMoveCheckedToPantry}
          onClearChecked={handleClearCheckedShopping}
        />
      ) : subTab === 'cookable' ? (
        /* 子视图 4：根据现有食材推荐可制作的食物 */
        <div className="space-y-4">
          {cookableRecommendations.length === 0 ? (
            <EmptyState
              icon={<ChefHat className="h-7 w-7" strokeWidth={1.6} />}
              title="还没有可匹配的食谱"
              description="先去设置页导入新手示例包，或在下一阶段添加你的私人食谱，这里就会自动计算库存匹配度。"
              actionLabel="回到首页"
              onAction={() => onNavigateTab('home')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {cookableRecommendations.map((comp) => (
                <div key={comp.recipe.id} className="paper-card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-serif-display text-lg font-semibold text-[#46382F]">
                          {comp.recipe.title}
                        </h3>
                        <div className="mt-1 text-xs text-[#897B6D]">
                          <span>{comp.recipe.category}</span>
                          <span className="mx-1.5">·</span>
                          <span className="font-mono-num">
                            齐备 {comp.matchedCount}/{comp.totalRequired} 项材料
                          </span>
                          {comp.usesExpiringSoonCount > 0 && (
                            <>
                              <span className="mx-1.5">·</span>
                              <span className="font-medium text-[#C47861]">
                                可消耗 {comp.usesExpiringSoonCount} 项临期食材
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold ${
                          comp.hasAllIngredients ? 'text-[#6F7C5E]' : 'text-[#80654F]'
                        }`}
                      >
                        {comp.hasAllIngredients ? '材料齐备' : `缺 ${comp.missingItems.length} 项`}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 border-t border-[#E8DED0] pt-3">
                      {comp.details.map((d) => (
                        <div
                          key={d.ingredient.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="text-[#46382F]">{d.ingredient.name}</span>
                          <span
                            className={`font-mono-num ${
                              d.status === 'sufficient' ? 'text-[#6F7C5E]' : 'text-[#C47861]'
                            }`}
                          >
                            {d.status === 'sufficient'
                              ? `已有（需 ${d.ingredient.amount} ${d.ingredient.unit}）`
                              : `缺 ${d.missingAmount} ${d.missingUnit}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E8DED0] pt-3">
                    {!comp.hasAllIngredients && (
                      <button
                        type="button"
                        onClick={() => handleAddRecipeMissingToShopping(comp)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3.5 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
                      >
                        <ShoppingCart className="h-3.5 w-3.5 text-[#80654F]" />
                        <span>缺料加入购物清单</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenRecipe ? onOpenRecipe(comp.recipe.id) : onNavigateTab('create')
                      }
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-xs font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
                    >
                      <ChefHat className="h-3.5 w-3.5" />
                      <span>查看食谱</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* 子视图 1 & 2：库存清单 & 临期提醒 */
        <div className="flex flex-col gap-5 md:flex-row">
          {/* 平板左侧 14 类目导航栏 (>= 768px) */}
          {subTab === 'inventory' && (
            <aside className="hidden md:block md:w-52 md:shrink-0">
              <div className="paper-card p-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('全部')}
                  className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-xs font-medium transition-colors ${
                    selectedCategory === '全部'
                      ? 'bg-[#80654F] text-[#FFFDF8]'
                      : 'text-[#46382F] hover:bg-[#EFE8DC]/70'
                  }`}
                >
                  <span>全部分类</span>
                  <span className="font-mono-num">{pantryItems.length}</span>
                </button>
                <div className="my-1 border-t border-[#E8DED0]" />
                <div className="space-y-0.5">
                  {PANTRY_CATEGORIES.map((cat) => {
                    const count = categoryCounts.get(cat) ?? 0;
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`flex min-h-[38px] w-full items-center justify-between rounded-xl px-3 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#80654F] text-[#FFFDF8]'
                            : 'text-[#46382F] hover:bg-[#EFE8DC]/70'
                        }`}
                      >
                        <span className="truncate">{cat}</span>
                        <span
                          className={`font-mono-num ${
                            active ? 'text-[#FFFDF8]' : 'text-[#897B6D]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}

          {/* 右侧主列表区 */}
          <div className="min-w-0 flex-1 space-y-4">
            {/* 搜索框 + 手机端横向类目筛选 */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#897B6D]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索食材名称、分类或备注..."
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/75 pl-10 pr-4 text-sm text-[#46382F] placeholder:text-[#897B6D]"
                />
              </div>

              {subTab === 'inventory' && (
                <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('全部')}
                    className={`min-h-[38px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                      selectedCategory === '全部'
                        ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                        : 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F]'
                    }`}
                  >
                    全部 ({pantryItems.length})
                  </button>
                  {PANTRY_CATEGORIES.map((cat) => {
                    const cnt = categoryCounts.get(cat) ?? 0;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[38px] shrink-0 rounded-xl border px-3 text-xs font-medium whitespace-nowrap ${
                          selectedCategory === cat
                            ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                            : 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F]'
                        }`}
                      >
                        {cat} {cnt > 0 ? `(${cnt})` : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 食材卡片网格 */}
            {filteredInventory.length === 0 ? (
              <EmptyState
                icon={
                  subTab === 'expiring' ? (
                    <AlertTriangle className="h-7 w-7" strokeWidth={1.6} />
                  ) : (
                    <UtensilsCrossed className="h-7 w-7" strokeWidth={1.6} />
                  )
                }
                title={
                  subTab === 'expiring'
                    ? '没有过期或 3 天内临期的食材'
                    : searchQuery || selectedCategory !== '全部'
                      ? '没有符合筛选条件的食材'
                      : '食材库还是空的'
                }
                description={
                  subTab === 'expiring'
                    ? '冰箱与储藏柜里的食材都在健康保质期内，继续保持。'
                    : searchQuery || selectedCategory !== '全部'
                      ? '试试清空搜索关键字或切换回「全部分类」。'
                      : '记下冰箱或储藏柜里的常用原料，制作食谱时会自动比对缺料。'
                }
                actionLabel={
                  subTab === 'inventory' && !searchQuery && selectedCategory === '全部'
                    ? '添加第一样食材'
                    : searchQuery || selectedCategory !== '全部'
                      ? '查看全部食材'
                      : undefined
                }
                onAction={() => {
                  if (searchQuery || selectedCategory !== '全部') {
                    setSearchQuery('');
                    setSelectedCategory('全部');
                  } else {
                    setEditingItem(null);
                    setSheetOpen(true);
                  }
                }}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredInventory.map((item) => (
                  <div
                    key={item.id}
                    className="paper-card flex items-stretch justify-between gap-3 p-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setSheetOpen(true);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="truncate text-base font-semibold text-[#46382F]">
                          {item.name}
                        </h3>
                        {renderExpiryLabel(item)}
                      </div>

                      <div className="mt-1 text-xs text-[#897B6D]">
                        <span>{item.category}</span>
                        <span className="mx-1.5">·</span>
                        <span>{item.storageMethod}</span>
                        <span className="mx-1.5">·</span>
                        <span className="font-mono-num">购于 {item.purchaseDate}</span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <span className="font-mono-num text-lg font-semibold text-[#46382F]">
                          {item.quantity} {item.unit}
                        </span>
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleRestock(item);
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              void handleToggleRestock(item);
                            }
                          }}
                          className={`text-xs font-medium underline-offset-2 hover:underline ${
                            item.needsRestock ? 'text-[#C47861]' : 'text-[#897B6D]'
                          }`}
                        >
                          {item.needsRestock ? '已标需补货' : '标为需补货'}
                        </span>
                      </div>
                    </button>

                    {/* 右侧单手友好 +/- 步进控制 */}
                    <div className="flex flex-col justify-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStepQuantity(item, 1)}
                        aria-label={`增加 ${item.name} 库存`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8DED0] bg-[#F7F2E9] text-[#46382F] hover:bg-[#EFE8DC] active:scale-95"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepQuantity(item, -1)}
                        aria-label={`减少 ${item.name} 库存`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8DED0] bg-[#F7F2E9] text-[#46382F] hover:bg-[#EFE8DC] active:scale-95"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PantryItemSheet
        open={sheetOpen}
        editingItem={editingItem}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveItem}
        onDelete={handleDeleteItem}
      />
    </div>
  );
};
