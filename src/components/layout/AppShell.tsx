import React from 'react';
import {
  Award,
  BookOpen,
  ChefHat,
  Flame,
  Home,
  Lightbulb,
  Settings,
  Sparkles,
  Target,
  UtensilsCrossed,
} from 'lucide-react';
import type {MainTab, SubView} from '../../types/models';
import {OfflineIndicator} from '../pwa/OfflineIndicator';
import {PWAInstallButton} from '../pwa/PWAInstallButton';

interface AppShellProps {
  activeTab: MainTab;
  activeSubView: SubView;
  onSelectTab: (tab: MainTab) => void;
  onSelectSubView: (subView: SubView) => void;
  children: React.ReactNode;
}

const PRIMARY_TABS: Array<{
  id: MainTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
}> = [
  {id: 'home', label: '首页 Home', mobileLabel: '首页', icon: Home},
  {id: 'inspiration', label: '灵感收藏', mobileLabel: '灵感', icon: Lightbulb},
  {id: 'create', label: '开始制作', mobileLabel: '制作', icon: ChefHat},
  {id: 'pantry', label: '我的食材', mobileLabel: '食材', icon: UtensilsCrossed},
  {id: 'journal', label: '美食日记', mobileLabel: '日记', icon: BookOpen},
];

const SECONDARY_VIEWS: Array<{
  id: Exclude<SubView, 'main'>;
  label: string;
  icon: React.ComponentType<{className?: string; strokeWidth?: number}>;
}> = [
  {id: 'skills', label: '我的技能树', icon: Sparkles},
  {id: 'challenges', label: '每周美食挑战', icon: Target},
  {id: 'achievements', label: '生活成就与减屏', icon: Award},
  {id: 'settings', label: '设置与数据备份', icon: Settings},
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  activeSubView,
  onSelectTab,
  onSelectSubView,
  children,
}) => {
  return (
    <div className="min-h-dvh bg-[#F7F2E9] text-[#46382F] md:flex">
      {/* 平板与桌面端左侧固定手账边栏 (>= 768px) */}
      <aside
        aria-label="主导航边栏"
        className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-[#E8DED0] md:bg-[#EFE8DC]/75 md:px-4 md:py-6 lg:w-64 lg:px-5"
      >
        <div>
          <div className="px-2 pb-6">
            <button
              type="button"
              onClick={() => {
                onSelectSubView('main');
                onSelectTab('home');
              }}
              className="text-left focus-visible:rounded-lg"
            >
              <div className="font-serif-display text-xl font-semibold tracking-tight text-[#46382F]">
                Made by Me
              </div>
            </button>
          </div>

          <nav className="space-y-1">
            {PRIMARY_TABS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSubView === 'main' && activeTab === item.id;
              const isCreate = item.id === 'create';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSubView('main');
                    onSelectTab(item.id);
                  }}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#80654F] text-[#FFFDF8]'
                      : isCreate
                        ? 'border border-[#80654F]/30 bg-[#FFFDF8] text-[#46382F] hover:bg-[#FFFDF8]/80'
                        : 'text-[#46382F] hover:bg-[#E9DFD0]/75'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-[#FFFDF8]' : 'text-[#80654F]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="my-5 border-t border-[#E8DED0]" />

          <div className="space-y-1">
            <div className="px-3 pb-1 text-xs font-medium text-[#897B6D]">手账成长与管理</div>
            {SECONDARY_VIEWS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSubView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSubView(item.id)}
                  className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#46382F] text-[#FFFDF8]'
                      : 'text-[#897B6D] hover:bg-[#E9DFD0]/75 hover:text-[#46382F]'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-[#FFFDF8]' : 'text-[#80654F]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4">
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* 主内容区域 */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 手机端顶部极简栏 (< 768px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E8DED0] bg-[#F7F2E9]/92 px-4 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={() => {
              onSelectSubView('main');
              onSelectTab('home');
            }}
            className="font-serif-display text-lg font-semibold tracking-tight text-[#46382F] whitespace-nowrap"
          >
            Made by Me
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectSubView('skills')}
              aria-label="我的技能树"
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                activeSubView === 'skills'
                  ? 'bg-[#80654F] text-[#FFFDF8]'
                  : 'text-[#80654F] hover:bg-[#EFE8DC]'
              }`}
            >
              <Sparkles className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => onSelectSubView('settings')}
              aria-label="设置与数据备份"
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                activeSubView === 'settings'
                  ? 'bg-[#80654F] text-[#FFFDF8]'
                  : 'text-[#80654F] hover:bg-[#EFE8DC]'
              }`}
            >
              <Settings className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-10 md:pt-8">
          <OfflineIndicator />
          {children}
        </main>
      </div>

      {/* 手机端底部固定 5 主导航 (< 768px) */}
      <nav
        aria-label="底部主导航"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E8DED0] bg-[#FFFDF8]/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-[64px] grid-cols-5 items-center px-1">
          {PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSubView === 'main' && activeTab === item.id;
            const isCenterCreate = item.id === 'create';

            if (isCenterCreate) {
              return (
                <div key={item.id} className="flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSubView('main');
                      onSelectTab('create');
                    }}
                    aria-label="开始制作"
                    className={`-mt-4 flex h-13 w-13 flex-col items-center justify-center rounded-2xl border-2 border-[#FFFDF8] shadow-sm transition-transform active:scale-95 ${
                      isActive
                        ? 'bg-[#46382F] text-[#FFFDF8]'
                        : 'bg-[#80654F] text-[#FFFDF8] hover:bg-[#6E5643]'
                    }`}
                  >
                    <Flame className="h-5 w-5" strokeWidth={1.75} />
                    <span className="mt-0.5 text-[10px] font-medium leading-none whitespace-nowrap">
                      制作
                    </span>
                  </button>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSubView('main');
                  onSelectTab(item.id);
                }}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 transition-colors"
              >
                <Icon
                  className={`h-5 w-5 ${isActive ? 'text-[#80654F]' : 'text-[#897B6D]'}`}
                  strokeWidth={isActive ? 2.1 : 1.75}
                />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap ${
                    isActive ? 'font-semibold text-[#46382F]' : 'font-medium text-[#897B6D]'
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
