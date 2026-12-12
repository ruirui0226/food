import React, {createContext, useCallback, useContext, useState} from 'react';
import {AlertCircle, CheckCircle2, Info, X} from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), {id, message, type}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  return (
    <ToastContext.Provider value={{showToast}}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 md:items-end md:px-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-md transition-all ${
              toast.type === 'error'
                ? 'border-[#C47861]/45 bg-[#FFFDF8] text-[#46382F]'
                : toast.type === 'info'
                  ? 'border-[#E8DED0] bg-[#FFFDF8] text-[#46382F]'
                  : 'border-[#A8B09A]/60 bg-[#FFFDF8] text-[#46382F]'
            }`}
          >
            {toast.type === 'error' && (
              <AlertCircle className="h-4 w-4 shrink-0 text-[#C47861]" strokeWidth={1.75} />
            )}
            {toast.type === 'info' && (
              <Info className="h-4 w-4 shrink-0 text-[#80654F]" strokeWidth={1.75} />
            )}
            {toast.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#6F7C5E]" strokeWidth={1.75} />
            )}
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="关闭提示"
              className="ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#897B6D] hover:bg-[#EFE8DC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
