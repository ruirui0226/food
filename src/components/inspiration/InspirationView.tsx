import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowUpDown,
  Lightbulb,
  Mic,
  Plus,
  Search,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {inspirationsRepo} from '../../db/repositories';
import type {
  Inspiration,
  InspirationSource,
  InspirationStatus,
} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';
import {EmptyState, ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';
import {AddInspirationSheet} from './AddInspirationSheet';
import {InspirationDetailSheet} from './InspirationDetailSheet';

interface InspirationViewProps {
  refreshToken: number;
  onDataChanged: () => void;
  onConvertInspirationToRecipe: (item: Inspiration) => void;
  onOpenLinkedRecipe: (recipeId: string) => void;
}

const STATUS_TABS: Array<{id: 'all' | InspirationStatus; label: string}> = [
  {id: 'all', label: '全部'},
  {id: 'want', label: '想做'},
  {id: 'preparing', label: '准备中'},
  {id: 'cooking', label: '制作中'},
  {id: 'done', label: '已完成'},
];

const STATUS_TEXT: Record<InspirationStatus, string> = {
  want: '想做',
  preparing: '准备中',
  cooking: '制作中',
  done: '已完成',
};

const DIFFICULTY_RANK: Record<string, number> = {easy: 1, medium: 2, hard: 3};

export const InspirationView: React.FC<InspirationViewProps> = ({
  refreshToken,
  onDataChanged,
  onConvertInspirationToRecipe,
  onOpenLinkedRecipe,
}) => {
  const {showToast} = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Inspiration[]>([]);

  const [statusFilter, setStatusFilter] = useState<'all' | InspirationStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | InspirationSource>('all');
  const [offlineOnly, setOfflineOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'fastest' | 'easiest'>('newest');
  const [searchQuery, setSearchQuery] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Inspiration | null>(null);
  const [selectedItem, setSelectedItem] = useState<Inspiration | null>(null);

  const loadInspirations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await inspirationsRepo.list();
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取灵感收藏失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInspirations();
  }, [loadInspirations, refreshToken]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result = items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && item.sourcePlatform !== sourceFilter) return false;
      if (offlineOnly && !item.isOfflineReady) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.textNotes.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'fastest') {
      return [...result].sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
    }
    if (sortBy === 'easiest') {
      return [...result].sort(
        (a, b) => (DIFFICULTY_RANK[a.difficulty] ?? 2) - (DIFFICULTY_RANK[b.difficulty] ?? 2),
      );
    }
    return [...result].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, statusFilter, sourceFilter, offlineOnly, sortBy, searchQuery]);

  const handleSave = async (item: Inspiration) => {
    await inspirationsRepo.save(item);
    await loadInspirations();
    onDataChanged();
    showToast(`已收藏灵感「${item.title}」。`);
  };

  const handleDelete = async (id: string) => {
    await inspirationsRepo.remove(id);
    setSelectedItem(null);
    await loadInspirations();
    onDataChanged();
    showToast('已删除该条灵感。', 'info');
  };

  const handleStatusChange = async (item: Inspiration, nextStatus: InspirationStatus) => {
    const updated: Inspiration = {
      ...item,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
      syncVersion: item.syncVersion + 1,
    };
    await inspirationsRepo.save(updated);
    setSelectedItem(updated);
    setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
    onDataChanged();
    showToast(`状态已更新为「${STATUS_TEXT[nextStatus]}」。`);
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
    return <ErrorBanner message={error} onRetry={loadInspirations} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            灵感收藏馆
          </h1>
          <div className="mt-1 text-xs text-[#897B6D]">
            <span>共 <strong className="font-mono-num text-[#46382F]">{items.length}</strong> 条收藏</span>
            <span className="mx-1.5">·</span>
            <span>
              {items.filter((i) => i.isOfflineReady).length} 条已可离线查看
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setAddOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>收下新灵感</span>
        </button>
      </div>

      {/* 状态分段筛选 */}
      <div className="grid grid-cols-5 gap-1 rounded-2xl border border-[#E8DED0] bg-[#EFE8DC] p-1">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[40px] rounded-xl px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === tab.id
                ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs'
                : 'text-[#897B6D] hover:text-[#46382F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 搜索、平台筛选与排序条 */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#897B6D]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索菜名、平台、标签或笔记内容..."
            className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/75 pl-10 pr-4 text-sm text-[#46382F] placeholder:text-[#897B6D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | InspirationSource)}
            aria-label="按来源平台筛选"
            className="min-h-[44px] rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs font-medium text-[#46382F]"
          >
            <option value="all">全部来源</option>
            <option value="小红书">小红书</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram">Instagram</option>
            <option value="Pinterest">Pinterest</option>
            <option value="YouTube">YouTube</option>
            <option value="网页">网页</option>
            <option value="原创">原创</option>
          </select>

          <button
            type="button"
            onClick={() => setOfflineOnly((v) => !v)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              offlineOnly
                ? 'border-[#A8B09A] bg-[#A8B09A]/25 text-[#46382F]'
                : 'border-[#E8DED0] bg-[#FFFDF8] text-[#897B6D]'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>仅可离线</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSortBy((s) =>
                s === 'newest' ? 'fastest' : s === 'fastest' ? 'easiest' : 'newest',
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3 text-xs font-medium text-[#46382F] whitespace-nowrap"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-[#80654F]" />
            <span>
              {sortBy === 'newest' ? '最新收藏' : sortBy === 'fastest' ? '耗时最短' : '最易上手'}
            </span>
          </button>
        </div>
      </div>

      {/* 灵感卡片网格 */}
      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-7 w-7" strokeWidth={1.6} />}
          title={items.length === 0 ? '灵感手账还是空白的' : '没有符合条件的灵感'}
          description={
            items.length === 0
              ? '刷到想做的甜品或料理时，复制链接、保存截图或录一段语音记在这里，不再埋没在社交软件收藏夹里。'
              : '尝试清空搜索词或切换回「全部来源」。'
          }
          actionLabel={items.length === 0 ? '记下第一条灵感' : '重置筛选'}
          onAction={() => {
            if (items.length === 0) {
              setEditingItem(null);
              setAddOpen(true);
            } else {
              setStatusFilter('all');
              setSourceFilter('all');
              setOfflineOnly(false);
              setSearchQuery('');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedItem(item)}
              className="paper-card flex flex-col overflow-hidden p-4 text-left transition-colors hover:bg-[#FFFDF8]/90"
            >
              <MediaImage
                mediaId={item.coverMediaId}
                alt={item.title}
                aspectClassName="aspect-[4/3]"
                fallbackTitle={item.title}
              />

              <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#897B6D]">
                <span className="truncate">
                  {item.sourcePlatform} · {item.category}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 font-medium ${
                    item.isOfflineReady ? 'text-[#6F7C5E]' : 'text-[#80654F]'
                  }`}
                >
                  {item.isOfflineReady ? (
                    <>
                      <Wifi className="h-3 w-3" />
                      可离线
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3" />
                      外链
                    </>
                  )}
                </span>
              </div>

              <h3 className="mt-1.5 line-clamp-2 font-serif-display text-lg font-semibold text-[#46382F]">
                {item.title}
              </h3>

              {item.textNotes && (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#897B6D]">
                  {item.textNotes}
                </p>
              )}

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E8DED0] pt-3 text-xs text-[#897B6D]">
                <span className="font-mono-num">
                  {STATUS_TEXT[item.status]} · {item.estimatedMinutes} 分钟
                </span>
                {item.voiceMediaId && (
                  <span className="inline-flex items-center gap-1 text-[#80654F]">
                    <Mic className="h-3.5 w-3.5" />
                    语音
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      <AddInspirationSheet
        open={addOpen}
        editingItem={editingItem}
        onClose={() => setAddOpen(false)}
        onSave={handleSave}
      />

      <InspirationDetailSheet
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onEdit={(item) => {
          setSelectedItem(null);
          setEditingItem(item);
          setAddOpen(true);
        }}
        onDelete={handleDelete}
        onChangeStatus={handleStatusChange}
        onConvertToRecipe={(item) => {
          setSelectedItem(null);
          onConvertInspirationToRecipe(item);
        }}
        onOpenLinkedRecipe={(recipeId) => {
          setSelectedItem(null);
          onOpenLinkedRecipe(recipeId);
        }}
      />
    </div>
  );
};
