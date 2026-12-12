import React, {useState} from 'react';
import {
  BellRing,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  formatTimerSeconds,
  type KitchenTimer,
} from '../../hooks/useCookingTimers';

interface TimerHubPanelProps {
  timers: KitchenTimer[];
  onAddTimer: (label: string, totalSeconds: number) => void;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onAddMinute: (id: string) => void;
  onRemoveTimer: (id: string) => void;
  onDismissFinished: (id: string) => void;
}

const PRESET_MINUTES = [3, 5, 10, 15, 25, 30];

export const TimerHubPanel: React.FC<TimerHubPanelProps> = ({
  timers,
  onAddTimer,
  onToggleTimer,
  onResetTimer,
  onAddMinute,
  onRemoveTimer,
  onDismissFinished,
}) => {
  const [labelInput, setLabelInput] = useState('');
  const [minutesInput, setMinutesInput] = useState('10');

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(minutesInput);
    if (!Number.isFinite(mins) || mins <= 0) return;
    onAddTimer(labelInput.trim() || `${mins}分钟计时`, Math.round(mins * 60));
    setLabelInput('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Timer className="h-5 w-5 text-[#80654F]" strokeWidth={1.75} />
          <h3 className="font-serif-display text-lg font-semibold text-[#46382F]">
            厨房多计时器
          </h3>
        </div>
        <span className="font-mono-num text-xs text-[#897B6D]">
          运行中 {timers.filter((t) => t.isRunning).length} 个
        </span>
      </div>

      {/* 快捷分钟预设 */}
      <div className="flex flex-wrap gap-1.5">
        {PRESET_MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onAddTimer(`${m} 分钟计时`, m * 60)}
            className="font-mono-num min-h-[38px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F] hover:bg-[#EFE8DC]"
          >
            +{m}m
          </button>
        ))}
      </div>

      {/* 自定义计时器表单 */}
      <form onSubmit={handleCreateCustom} className="flex gap-2">
        <input
          type="text"
          value={labelInput}
          onChange={(e) => setLabelInput(e.target.value)}
          placeholder="名称（如：烤箱预热）"
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-xs text-[#46382F] placeholder:text-[#897B6D]"
        />
        <input
          type="number"
          min={1}
          max={480}
          value={minutesInput}
          onChange={(e) => setMinutesInput(e.target.value)}
          aria-label="计时分钟数"
          className="font-mono-num min-h-[44px] w-16 shrink-0 rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-2.5 text-center text-sm text-[#46382F]"
        />
        <button
          type="submit"
          aria-label="新增计时器"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#80654F] px-3.5 text-xs font-medium text-[#FFFDF8] hover:bg-[#6E5643]"
        >
          <Plus className="h-4 w-4" />
          <span>添加</span>
        </button>
      </form>

      {/* 活动计时器卡片列表 */}
      {timers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E8DED0] bg-[#F7F2E9]/60 p-5 text-center text-xs text-[#897B6D]">
          点击上方快捷分钟或输入名称新增计时器，支持多个计时同时倒数。
        </div>
      ) : (
        <div className="space-y-3">
          {timers.map((timer) => {
            const pct =
              timer.totalSeconds > 0
                ? Math.round((timer.remainingSeconds / timer.totalSeconds) * 100)
                : 0;

            return (
              <div
                key={timer.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  timer.isFinished
                    ? 'border-[#C47861] bg-[#C47861]/12'
                    : 'border-[#E8DED0] bg-[#FFFDF8]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {timer.isFinished && (
                        <BellRing className="h-4 w-4 shrink-0 text-[#C47861]" />
                      )}
                      <span className="truncate text-sm font-semibold text-[#46382F]">
                        {timer.label}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#897B6D]">
                      {timer.isFinished
                        ? '时间到！请查看灶台或烤箱'
                        : timer.isRunning
                          ? '正在倒计时'
                          : '已暂停'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveTimer(timer.id)}
                    aria-label={`删除计时器 ${timer.label}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#C47861]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <span
                    className={`font-mono-num text-3xl font-semibold tracking-tight ${
                      timer.isFinished ? 'text-[#C47861]' : 'text-[#46382F]'
                    }`}
                  >
                    {formatTimerSeconds(timer.remainingSeconds)}
                  </span>
                  <span className="font-mono-num text-xs text-[#897B6D]">
                    共 {Math.round(timer.totalSeconds / 60)}m
                  </span>
                </div>

                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                  <div
                    className={`h-full transition-all ${
                      timer.isFinished ? 'bg-[#C47861]' : 'bg-[#A8B09A]'
                    }`}
                    style={{width: `${pct}%`}}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {timer.isFinished ? (
                    <button
                      type="button"
                      onClick={() => onDismissFinished(timer.id)}
                      className="min-h-[40px] flex-1 rounded-xl bg-[#C47861] px-3 text-xs font-medium text-[#FFFDF8]"
                    >
                      收到提醒并复位
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleTimer(timer.id)}
                      className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-medium ${
                        timer.isRunning
                          ? 'border border-[#E8DED0] bg-[#F7F2E9] text-[#46382F]'
                          : 'bg-[#80654F] text-[#FFFDF8]'
                      }`}
                    >
                      {timer.isRunning ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>暂停</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>继续</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onAddMinute(timer.id)}
                    className="font-mono-num min-h-[40px] rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-3 text-xs font-medium text-[#46382F]"
                  >
                    +1m
                  </button>

                  <button
                    type="button"
                    onClick={() => onResetTimer(timer.id)}
                    aria-label="重置计时器"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DED0] bg-[#F7F2E9] text-[#46382F]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
