import React, {useState} from 'react';
import {
  ChefHat,
  Edit3,
  ExternalLink,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useMediaObjectUrl} from '../../hooks/useMediaObjectUrl';
import type {Inspiration, InspirationStatus} from '../../types/models';
import {MediaImage} from '../layout/MediaImage';

interface InspirationDetailSheetProps {
  item: Inspiration | null;
  onClose: () => void;
  onEdit: (item: Inspiration) => void;
  onDelete: (id: string) => Promise<void>;
  onChangeStatus: (item: Inspiration, status: InspirationStatus) => Promise<void>;
  onConvertToRecipe: (item: Inspiration) => void;
  onOpenLinkedRecipe: (recipeId: string) => void;
}

const STATUS_OPTIONS: Array<{id: InspirationStatus; label: string}> = [
  {id: 'want', label: '想做'},
  {id: 'preparing', label: '准备中'},
  {id: 'cooking', label: '制作中'},
  {id: 'done', label: '已完成'},
];

const DIFFICULTY_TEXT: Record<string, string> = {
  easy: '简单上手',
  medium: '中等',
  hard: '进阶挑战',
};

export const InspirationDetailSheet: React.FC<InspirationDetailSheetProps> = ({
  item,
  onClose,
  onEdit,
  onDelete,
  onChangeStatus,
  onConvertToRecipe,
  onOpenLinkedRecipe,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const voiceUrl = useMediaObjectUrl(item?.voiceMediaId);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/45 backdrop-blur-[2px] md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-5 pb-8 shadow-xl md:rounded-2xl md:p-6">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E8DED0] md:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#897B6D]">
              <span>{item.sourcePlatform}</span>
              <span>·</span>
              <span>{item.category}</span>
              <span>·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  item.isOfflineReady ? 'text-[#6F7C5E]' : 'text-[#80654F]'
                }`}
              >
                {item.isOfflineReady ? (
                  <>
                    <Wifi className="h-3 w-3" />
                    可离线查看
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3" />
                    仅链接（需联网）
                  </>
                )}
              </span>
            </div>
            <h2 className="mt-1 font-serif-display text-xl font-semibold text-[#46382F] md:text-2xl">
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {item.coverMediaId && (
            <MediaImage
              mediaId={item.coverMediaId}
              alt={item.title}
              aspectClassName="aspect-[4/3]"
            />
          )}

          {item.extraMediaIds.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {item.extraMediaIds.map((mId) => (
                <MediaImage
                  key={mId}
                  mediaId={mId}
                  alt={`${item.title} 附图`}
                  aspectClassName="aspect-square"
                />
              ))}
            </div>
          )}

          {voiceUrl && (
            <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9] p-3">
              <div className="mb-1.5 text-xs font-medium text-[#80654F]">我的语音笔记</div>
              <audio controls src={voiceUrl} className="h-10 w-full" />
            </div>
          )}

          {/* 状态快速切换 */}
          <div>
            <div className="mb-1.5 text-xs text-[#897B6D]">制作进展状态</div>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#E8DED0] bg-[#EFE8DC] p-1">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeStatus(item, opt.id)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                    item.status === opt.id
                      ? 'bg-[#FFFDF8] text-[#46382F] shadow-xs'
                      : 'text-[#897B6D] hover:text-[#46382F]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-[#897B6D]">
            <span>难度：{DIFFICULTY_TEXT[item.difficulty] ?? item.difficulty}</span>
            <span className="mx-1.5">·</span>
            <span className="font-mono-num">预计 {item.estimatedMinutes} 分钟</span>
            <span className="mx-1.5">·</span>
            <span className="font-mono-num">收藏于 {item.createdAt.slice(0, 10)}</span>
            {item.tags.length > 0 && (
              <>
                <span className="mx-1.5">·</span>
                <span>{item.tags.join(' / ')}</span>
              </>
            )}
          </div>

          {item.textNotes && (
            <div className="rounded-2xl border border-[#E8DED0] bg-[#F7F2E9]/80 p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#46382F]">
              {item.textNotes}
            </div>
          )}

          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 py-2.5 text-xs font-medium text-[#80654F] hover:bg-[#EFE8DC]"
            >
              <span className="truncate pr-3">原教程链接：{item.sourceUrl}</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
          )}

          {/* 底部主操作区 */}
          <div className="flex flex-col gap-2.5 border-t border-[#E8DED0] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
              >
                <Edit3 className="h-4 w-4 text-[#80654F]" />
                <span>编辑</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C47861]/45 px-4 py-2 text-sm font-medium text-[#C47861] hover:bg-[#C47861]/10"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>删除</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="min-h-[44px] rounded-xl bg-[#C47861] px-4 py-2 text-sm font-medium text-[#FFFDF8]"
                >
                  确认删除
                </button>
              )}
            </div>

            {item.linkedRecipeId ? (
              <button
                type="button"
                onClick={() => onOpenLinkedRecipe(item.linkedRecipeId!)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-5 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
              >
                <ChefHat className="h-4 w-4" />
                <span>打开关联食谱</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onConvertToRecipe(item)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-5 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
              >
                <ChefHat className="h-4 w-4" />
                <span>整理为私人食谱</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
