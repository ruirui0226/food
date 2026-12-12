import React from 'react';
import {AlertCircle, RefreshCw} from 'lucide-react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}) => {
  return (
    <div className="paper-card flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E8DED0] bg-[#F7F2E9] text-[#80654F]">
        {icon}
      </div>
      <h3 className="mt-4 font-serif-display text-lg font-semibold text-[#46382F]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#897B6D]">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#80654F] px-5 py-2.5 text-sm font-medium text-[#FFFDF8] transition-colors hover:bg-[#6E5643]"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2.5 text-sm font-medium text-[#46382F] transition-colors hover:bg-[#EFE8DC]"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const LoadingSkeleton: React.FC<{rows?: number}> = ({rows = 3}) => {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="正在加载本地手账数据">
      {Array.from({length: rows}).map((_, idx) => (
        <div
          key={idx}
          className="h-28 w-full animate-pulse rounded-2xl border border-[#E8DED0] bg-[#EFE8DC]/70"
        />
      ))}
    </div>
  );
};

export const ErrorBanner: React.FC<{message: string; onRetry?: () => void}> = ({
  message,
  onRetry,
}) => {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-[#C47861]/45 bg-[#FFFDF8] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#C47861]" strokeWidth={1.75} />
        <div>
          <div className="text-sm font-semibold text-[#46382F]">操作遇到问题</div>
          <p className="mt-0.5 text-xs leading-relaxed text-[#897B6D]">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 py-2 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>重试</span>
        </button>
      )}
    </div>
  );
};
