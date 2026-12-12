import React, {useState} from 'react';
import {Check, PackagePlus, Plus, RefreshCw, ShoppingBag, Trash2} from 'lucide-react';
import {
  PANTRY_CATEGORIES,
  type PantryCategory,
  type PantryItem,
  type ShoppingListItem,
  UNIT_TYPES,
  type UnitType,
} from '../../types/models';
import {EmptyState} from '../layout/StateViews';

interface ShoppingListPanelProps {
  items: ShoppingListItem[];
  pantryItems: PantryItem[];
  onAddManual: (item: Omit<ShoppingListItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleChecked: (item: ShoppingListItem) => Promise<void>;
  onRemoveItem: (id: string) => Promise<void>;
  onSyncRestockFromPantry: () => Promise<number>;
  onMoveCheckedToPantry: () => Promise<number>;
  onClearChecked: () => Promise<void>;
}

export const ShoppingListPanel: React.FC<ShoppingListPanelProps> = ({
  items,
  pantryItems,
  onAddManual,
  onToggleChecked,
  onRemoveItem,
  onSyncRestockFromPantry,
  onMoveCheckedToPantry,
  onClearChecked,
}) => {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState<UnitType>('个');
  const [category, setCategory] = useState<PantryCategory>('其他');
  const [submitting, setSubmitting] = useState(false);

  const restockCandidateCount = pantryItems.filter(
    (p) => p.needsRestock || p.quantity <= 0,
  ).length;
  const checkedCount = items.filter((i) => i.checked).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const num = Number(amount);
    if (!trimmed || !Number.isFinite(num) || num <= 0) return;
    setSubmitting(true);
    try {
      await onAddManual({
        name: trimmed,
        category,
        amount: num,
        unit,
        sourceType: 'manual',
        sourceLabel: '手动添加',
        checked: false,
      });
      setName('');
      setAmount('1');
    } finally {
      setSubmitting(false);
    }
  };

  const sourceText = (item: ShoppingListItem) => {
    if (item.sourceLabel) return item.sourceLabel;
    if (item.sourceType === 'pantry_restock') return '库存补货';
    if (item.sourceType === 'recipe_shortage') return '食谱缺料';
    return '手动添加';
  };

  return (
    <div className="space-y-4">
      {/* 快捷手动新增与库存补货同步 */}
      <div className="paper-card p-4 md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
              采购购物清单
            </h2>
            <p className="mt-0.5 text-xs text-[#897B6D]">
              自动汇集库存补货与食谱缺少材料，去买菜时可单手点击整行打勾。
            </p>
          </div>
          {restockCandidateCount > 0 && (
            <button
              type="button"
              onClick={onSyncRestockFromPantry}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#80654F]/40 bg-[#F7F2E9] px-3.5 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#80654F]" />
              <span>导入需补货食材 ({restockCandidateCount})</span>
            </button>
          )}
        </div>

        <form onSubmit={handleAdd} className="mt-4 grid grid-cols-12 gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="临时添一项待买食材..."
            className="col-span-12 min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D] sm:col-span-5"
          />
          <input
            type="number"
            step="any"
            min={0.1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-label="购买数量"
            className="font-mono-num col-span-4 min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F] sm:col-span-2"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as UnitType)}
            aria-label="购买单位"
            className="col-span-4 min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2 text-sm text-[#46382F] sm:col-span-2"
          >
            {UNIT_TYPES.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PantryCategory)}
            aria-label="购买分类"
            className="col-span-4 min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2 text-xs text-[#46382F] sm:col-span-3"
          >
            {PANTRY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="col-span-12 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>加入购物清单</span>
          </button>
        </form>
      </div>

      {/* 购物条目列表 */}
      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-7 w-7" strokeWidth={1.6} />}
          title="采购篮还是空的"
          description="当食材标记「需要补货」，或发现某道食谱缺少材料时，它们都会自动汇总到这里。"
          actionLabel={restockCandidateCount > 0 ? `导入库存补货 (${restockCandidateCount})` : undefined}
          onAction={restockCandidateCount > 0 ? onSyncRestockFromPantry : undefined}
        />
      ) : (
        <div className="space-y-3">
          {checkedCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#A8B09A]/50 bg-[#A8B09A]/15 px-4 py-3">
              <span className="text-xs font-medium text-[#46382F]">
                已勾选 <span className="font-mono-num font-semibold">{checkedCount}</span> 项已买食材
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onMoveCheckedToPantry}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#80654F] px-3.5 py-1.5 text-xs font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  <span>一键入库 Pantry</span>
                </button>
                <button
                  type="button"
                  onClick={onClearChecked}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 py-1.5 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
                >
                  <span>清除已勾</span>
                </button>
              </div>
            </div>
          )}

          <div className="paper-card divide-y divide-[#E8DED0]">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => onToggleChecked(item)}
                  className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      item.checked
                        ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                        : 'border-[#80654F]/45 bg-[#FFFDF8]'
                    }`}
                  >
                    {item.checked && <Check className="h-4 w-4" strokeWidth={2.2} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm font-medium ${
                        item.checked ? 'text-[#897B6D] line-through' : 'text-[#46382F]'
                      }`}
                    >
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-[#897B6D]">
                      <span>{item.category}</span>
                      <span className="mx-1.5">·</span>
                      <span>{sourceText(item)}</span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num text-sm font-semibold text-[#46382F]">
                    {item.amount} {item.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`移除 ${item.name}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#C47861]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
