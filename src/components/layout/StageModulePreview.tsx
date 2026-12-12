import React, {useEffect, useState} from 'react';
import {
  Award,
  BookOpen,
  ChefHat,
  Lightbulb,
  Sparkles,
  Target,
  UtensilsCrossed,
} from 'lucide-react';
import {
  cookSessionsRepo,
  inspirationsRepo,
  pantryRepo,
  recipesRepo,
  skillsRepo,
} from '../../db/repositories';
import type {MainTab, SubView} from '../../types/models';
import {EmptyState, LoadingSkeleton} from './StateViews';

interface StageModulePreviewProps {
  activeTab: MainTab;
  activeSubView: SubView;
  refreshToken: number;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

export const StageModulePreview: React.FC<StageModulePreviewProps> = ({
  activeTab,
  activeSubView,
  refreshToken,
  onBackHome,
  onOpenSettings,
}) => {
  const [loading, setLoading] = useState(true);
  const [summaryItems, setSummaryItems] = useState<Array<{id: string; title: string; meta: string}>>([]);

  const viewKey = activeSubView !== 'main' ? activeSubView : activeTab;

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      try {
        if (viewKey === 'pantry') {
          const items = await pantryRepo.list();
          if (active) {
            setSummaryItems(
              items.map((i) => ({
                id: i.id,
                title: i.name,
                meta: `${i.category} · ${i.quantity} ${i.unit} · ${i.storageMethod}`,
              })),
            );
          }
        } else if (viewKey === 'inspiration') {
          const items = await inspirationsRepo.list();
          if (active) {
            setSummaryItems(
              items.map((i) => ({
                id: i.id,
                title: i.title,
                meta: `${i.sourcePlatform} · ${i.category} · ${i.isOfflineReady ? '可离线' : '外链'}`,
              })),
            );
          }
        } else if (viewKey === 'create') {
          const items = await recipesRepo.list();
          if (active) {
            setSummaryItems(
              items.map((r) => ({
                id: r.id,
                title: r.title,
                meta: `${r.category} · ${r.ingredients.length} 项材料 · ${r.steps.length} 步`,
              })),
            );
          }
        } else if (viewKey === 'skills') {
          const items = await skillsRepo.list();
          if (active) {
            setSummaryItems(
              items.map((s) => ({
                id: s.id,
                title: s.name,
                meta: `${s.domain} · ${s.status === 'mastered' ? '已掌握' : s.status === 'practicing' ? '练习中' : '未开始'}`,
              })),
            );
          }
        } else if (viewKey === 'journal') {
          const items = await cookSessionsRepo.list();
          if (active) {
            setSummaryItems(
              items.map((c) => ({
                id: c.id,
                title: c.recipeTitleSnapshot,
                meta: `${c.cookedAt.slice(0, 10)} · 满意度 ${c.satisfactionScore}/5`,
              })),
            );
          }
        } else {
          if (active) setSummaryItems([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSummary();
    return () => {
      active = false;
    };
  }, [viewKey, refreshToken]);

  const metaMap: Record<
    string,
    {title: string; stage: string; desc: string; icon: React.ReactNode}
  > = {
    pantry: {
      title: '我的食材 Pantry',
      stage: '阶段 2 待开发模块',
      desc: '将上线 14 类库存管理、保质期与临期提醒、单位换算及自动购物清单。下方显示当前本地数据库中的真实食材：',
      icon: <UtensilsCrossed className="h-7 w-7" strokeWidth={1.6} />,
    },
    inspiration: {
      title: '灵感收藏 Inspiration',
      stage: '阶段 2 待开发模块',
      desc: '将上线图片/截图/链接/语音笔记多介质收藏、离线可用标示及一键转为食谱。下方显示当前本地数据库中的真实收藏：',
      icon: <Lightbulb className="h-7 w-7" strokeWidth={1.6} />,
    },
    create: {
      title: '开始制作 & 专注模式 Cooking Mode',
      stage: '阶段 3–4 待开发模块',
      desc: '将上线制作前缺料比对、个人配方实验室与全屏多计时器 Cooking Mode。下方显示当前本地数据库中的真实食谱：',
      icon: <ChefHat className="h-7 w-7" strokeWidth={1.6} />,
    },
    journal: {
      title: '美食日记 Journal',
      stage: '阶段 5 待开发模块',
      desc: '将上线成品照片记录、四维评分与「首次 vs 最近」双版本对照。',
      icon: <BookOpen className="h-7 w-7" strokeWidth={1.6} />,
    },
    skills: {
      title: '我的技能树 My Skills',
      stage: '阶段 5 待开发模块',
      desc: '已预设四大领域 17 项厨房技能，阶段 5 将上线手动掌握标记与学习心得记录。',
      icon: <Sparkles className="h-7 w-7" strokeWidth={1.6} />,
    },
    challenges: {
      title: '每周美食挑战',
      stage: '阶段 5 待开发模块',
      desc: '阶段 5 将上线自定义每周目标设定、真实进度追踪与历史档案。',
      icon: <Target className="h-7 w-7" strokeWidth={1.6} />,
    },
    achievements: {
      title: '生活成就与减屏统计',
      stage: '阶段 5 待开发模块',
      desc: '阶段 5 将聚合下厨时长、作品数、挑战数与减少刷手机记录。',
      icon: <Award className="h-7 w-7" strokeWidth={1.6} />,
    },
  };

  const info = metaMap[viewKey] ?? metaMap.journal;

  if (loading) {
    return <LoadingSkeleton rows={3} />;
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="text-xs font-medium text-[#80654F]">{info.stage}</div>
        <h1 className="mt-1 font-serif-display text-2xl font-semibold text-[#46382F]">
          {info.title}
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-[#897B6D]">{info.desc}</p>
      </div>

      {summaryItems.length > 0 ? (
        <div className="paper-card divide-y divide-[#E8DED0]">
          {summaryItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
              <div>
                <div className="text-sm font-medium text-[#46382F]">{item.title}</div>
                <div className="mt-0.5 text-xs text-[#897B6D]">{item.meta}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={info.icon}
          title={`${info.title} 准备就绪`}
          description="当前该模块完整交互界面将在后续开发阶段逐一上线；你可以先回到首页或去设置页导入新手示例包与测试本地备份。"
          actionLabel="返回首页"
          onAction={onBackHome}
          secondaryLabel="前往设置与备份"
          onSecondaryAction={onOpenSettings}
        />
      )}
    </div>
  );
};
