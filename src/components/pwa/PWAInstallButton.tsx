import React, {useState} from 'react';
import {Download, Share, PlusSquare, CheckCircle2, X} from 'lucide-react';
import {usePWAInstall} from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-[#A8B09A]/50 bg-[#A8B09A]/15 px-3.5 py-2 text-xs font-medium text-[#46382F]">
        <CheckCircle2 className="h-4 w-4 text-[#6B755B]" strokeWidth={1.75} />
        <span>已安装为独立桌面应用</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] transition-colors hover:bg-[#6E5643] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" strokeWidth={1.75} />
        <span>{compact ? '安装 App' : '安装到桌面（离线可用）'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-3.5 py-2 text-xs font-medium text-[#46382F] transition-colors hover:bg-[#EFE8DC] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#80654F]" strokeWidth={1.75} />
        <span>{isIOS ? 'iPhone / iPad 安装指引' : '桌面安装说明'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#46382F]/40 p-0 backdrop-blur-[2px] md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="安装 Made by Me 到主屏幕"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-[#E8DED0] bg-[#FFFDF8] p-6 pb-8 shadow-xl md:rounded-2xl md:pb-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-serif-display text-lg font-semibold text-[#46382F]">
                  将 Made by Me 安装到主屏幕
                </h3>
                <p className="mt-1 text-xs text-[#897B6D]">
                  安装后可全屏离线打开，本地收藏与制作记录持久保存。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="关闭安装指引"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#46382F]"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-[#46382F]">
              {isIOS ? (
                <>
                  <div className="flex items-start gap-3 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] p-3.5">
                    <Share className="mt-0.5 h-5 w-5 shrink-0 text-[#80654F]" strokeWidth={1.75} />
                    <div>
                      <div className="font-medium">1. 点击 Safari 底部「分享」按钮</div>
                      <div className="mt-0.5 text-xs text-[#897B6D]">
                        请确保使用 iOS / iPadOS 原生 Safari 浏览器打开本页面。
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] p-3.5">
                    <PlusSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#80654F]" strokeWidth={1.75} />
                    <div>
                      <div className="font-medium">2. 下滑选择「添加到主屏幕」</div>
                      <div className="mt-0.5 text-xs text-[#897B6D]">
                        点击右上角「添加」后，即可在桌面像独立 App 一样运行。
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9] p-4 text-xs leading-relaxed text-[#46382F]">
                  在 Android Chrome 或桌面 Edge/Chrome 浏览器地址栏右侧点击「安装应用 / 添加到主屏幕」即可离线使用。若当前处于内嵌预览框，请先在新标签页中独立打开应用网址。
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#80654F] px-4 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
            >
              我知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
};
