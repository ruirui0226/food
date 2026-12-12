import React, {useEffect, useState} from 'react';
import {Trash2, X} from 'lucide-react';
import {
  PANTRY_CATEGORIES,
  type PantryCategory,
  type PantryItem,
  type StorageMethod,
  UNIT_TYPES,
  type UnitType,
} from '../../types/models';

interface PantryItemSheetProps {
  open: boolean;
  editingItem: PantryItem | null;
  onClose: () => void;
  onSave: (item: PantryItem) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const STORAGE_METHODS: StorageMethod[] = ['冷藏', '冷冻', '常温', '避光干燥'];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const PantryItemSheet: React.FC<PantryItemSheetProps> = ({
  open,
  editingItem,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PantryCategory>('乳制品');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<UnitType>('g');
  const [storageMethod, setStorageMethod] = useState<StorageMethod>('冷藏');
  const [purchaseDate, setPurchaseDate] = useState(todayIso());
  const [openedDate, setOpenedDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [needsRestock, setNeedsRestock] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setConfirmDelete(false);
    if (editingItem) {
      setName(editingItem.name);
      setCategory(editingItem.category);
      setQuantity(String(editingItem.quantity));
      setUnit(editingItem.unit);
      setStorageMethod(editingItem.storageMethod);
      setPurchaseDate(editingItem.purchaseDate || todayIso());
      setOpenedDate(editingItem.openedDate || '');
      setExpiryDate(editingItem.expiryDate || '');
      setNeedsRestock(editingItem.needsRestock);
      setNotes(editingItem.notes || '');
    } else {
      setName('');
      setCategory('乳制品');
      setQuantity('250');
      setUnit('g');
      setStorageMethod('冷藏');
      setPurchaseDate(todayIso());
      setOpenedDate('');
      setExpiryDate('');
      setNeedsRestock(false);
      setNotes('');
    }
  }, [open, editingItem]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('请输入食材名称。');
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty < 0) {
      setFormError('库存数量必须是大于或等于 0 的数字。');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const now = new Date().toISOString();
      const item: PantryItem = {
        id: editingItem?.id ?? `pantry_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        category,
        quantity: Math.round(parsedQty * 100) / 100,
        unit,
        purchaseDate: purchaseDate || todayIso(),
        openedDate: openedDate || undefined,
        expiryDate: expiryDate || undefined,
        storageMethod,
        needsRestock,
        notes: notes.trim(),
        updatedAt: now,
        syncVersion: (editingItem?.syncVersion ?? 0) + 1,
      };
      await onSave(item);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存食材失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingItem || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(editingItem.id);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '删除失败');
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingItem ? '编辑食材' : '添加食材'}
    >
      <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E8DED0] md:hidden" />

        <div className="flex items-center justify-between gap-3 border-b border-[#E8DED0] pb-3.5">
          <h2 className="font-serif-display text-xl font-semibold text-[#46382F]">
            {editingItem ? '编辑食材详情' : '添置新食材'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#46382F]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {formError && (
            <div className="rounded-xl border border-[#C47861]/45 bg-[#C47861]/10 px-3.5 py-2.5 text-xs font-medium text-[#C47861]">
              {formError}
            </div>
          )}

          {/* 分组 1：基础信息 */}
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#80654F]">基础信息</div>

            <div>
              <label htmlFor="pantry-name" className="mb-1 block text-xs text-[#897B6D]">
                食材名称 *
              </label>
              <input
                id="pantry-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：总统发酵黄油、宇治抹茶粉"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="pantry-cat" className="mb-1 block text-xs text-[#897B6D]">
                  食材分类
                </label>
                <select
                  id="pantry-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PantryCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                >
                  {PANTRY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pantry-qty" className="mb-1 block text-xs text-[#897B6D]">
                  当前库存
                </label>
                <input
                  id="pantry-qty"
                  type="number"
                  step="any"
                  min={0}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F]"
                />
              </div>

              <div>
                <label htmlFor="pantry-unit" className="mb-1 block text-xs text-[#897B6D]">
                  计量单位
                </label>
                <select
                  id="pantry-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as UnitType)}
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                >
                  {UNIT_TYPES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 分组 2：保鲜与日期 */}
          <div className="space-y-3 border-t border-[#E8DED0] pt-4">
            <div className="text-xs font-semibold text-[#80654F]">保鲜方式与日期</div>

            <div className="grid grid-cols-4 gap-2">
              {STORAGE_METHODS.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setStorageMethod(method)}
                  className={`min-h-[44px] rounded-xl border px-2 text-xs font-medium transition-colors ${
                    storageMethod === method
                      ? 'border-[#80654F] bg-[#80654F] text-[#FFFDF8]'
                      : 'border-[#E8DED0] bg-[#F7F2E9] text-[#46382F] hover:bg-[#EFE8DC]'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="pantry-purchase" className="mb-1 block text-xs text-[#897B6D]">
                  购买日期
                </label>
                <input
                  id="pantry-purchase"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
              </div>
              <div>
                <label htmlFor="pantry-opened" className="mb-1 block text-xs text-[#897B6D]">
                  开封日期（选填）
                </label>
                <input
                  id="pantry-opened"
                  type="date"
                  value={openedDate}
                  onChange={(e) => setOpenedDate(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
              </div>
              <div>
                <label htmlFor="pantry-expiry" className="mb-1 block text-xs text-[#897B6D]">
                  保质期至（选填）
                </label>
                <input
                  id="pantry-expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#897B6D]">快速设定保质期：</span>
              {[
                {label: '+3天', days: 3},
                {label: '+7天', days: 7},
                {label: '+30天', days: 30},
                {label: '+180天', days: 180},
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => setExpiryDate(addDaysFromToday(preset.days))}
                  className="min-h-[34px] rounded-lg border border-[#E8DED0] bg-[#F7F2E9] px-2.5 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* 分组 3：状态与备注 */}
          <div className="space-y-3 border-t border-[#E8DED0] pt-4">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 px-3.5 py-2">
              <div>
                <div className="text-sm font-medium text-[#46382F]">标记为需要补货</div>
                <div className="text-xs text-[#897B6D]">开启后可一键同步到采购购物清单</div>
              </div>
              <input
                type="checkbox"
                checked={needsRestock}
                onChange={(e) => setNeedsRestock(e.target.checked)}
                className="h-5 w-5 accent-[#80654F]"
              />
            </label>

            <div>
              <label htmlFor="pantry-notes" className="mb-1 block text-xs text-[#897B6D]">
                备注（品牌、口味或使用提醒）
              </label>
              <textarea
                id="pantry-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="例如：开封后建议 7 天内做完..."
                className="w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-[#E8DED0] pt-4 sm:flex-row sm:items-center sm:justify-between">
            {editingItem && onDelete ? (
              !confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C47861]/45 px-4 py-2 text-sm font-medium text-[#C47861] hover:bg-[#C47861]/10"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>删除食材</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleConfirmDelete}
                    className="min-h-[44px] rounded-xl bg-[#C47861] px-4 py-2 text-sm font-medium text-[#FFFDF8]"
                  >
                    确认删除
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] rounded-xl border border-[#E8DED0] px-3 py-2 text-xs font-medium text-[#46382F]"
                  >
                    取消
                  </button>
                </div>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2.5 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC] sm:flex-none"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] flex-1 rounded-xl bg-[#80654F] px-6 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50 sm:flex-none"
              >
                {saving ? '保存中...' : '保存食材'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
