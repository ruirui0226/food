import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Bell,
  Check,
  Database,
  Download,
  HardDrive,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  pantryRepo,
  screenTimeRepo,
  settingsRepo,
} from '../../db/repositories';
import {clearStarterSampleData, loadStarterSampleData} from '../../db/seedData';
import {exportFullBackupJson, restoreFullBackupJson} from '../../services/backupService';
import {
  cleanupOrphanMedia,
  formatBytes,
  getStorageBreakdown,
} from '../../services/mediaStorage';
import type {AppSettings, ScreenTimeLog, StorageBreakdown} from '../../types/models';
import {ErrorBanner, LoadingSkeleton} from '../layout/StateViews';
import {useToast} from '../layout/ToastContext';
import {PWAInstallButton} from '../pwa/PWAInstallButton';

interface SettingsViewProps {
  onDataChanged: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({onDataChanged}) => {
  const {showToast} = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [userNameDraft, setUserNameDraft] = useState('');
  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [screenLogs, setScreenLogs] = useState<ScreenTimeLog[]>([]);
  const [reducedMinsInput, setReducedMinsInput] = useState('30');
  const [reducedNoteInput, setReducedNoteInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmClearSample, setConfirmClearSample] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, breakdown, logs] = await Promise.all([
        settingsRepo.get(),
        getStorageBreakdown(),
        screenTimeRepo.list(),
      ]);
      setSettings(s);
      setUserNameDraft(s.userName);
      setStorage(breakdown);
      setScreenLogs(logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载设置与存储信息失败。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = userNameDraft.trim();
    if (!trimmed) {
      showToast('请输入厨房称呼后再保存。', 'error');
      return;
    }
    try {
      const updated = await settingsRepo.save({userName: trimmed});
      setSettings(updated);
      onDataChanged();
      showToast('已保存个人称呼设置。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败', 'error');
    }
  };

  const handleToggleSetting = async (
    key: 'keepScreenAwakeInCooking' | 'timerSoundEnabled' | 'timerNotificationEnabled',
  ) => {
    if (!settings) return;
    const nextVal = !settings[key];

    if (key === 'timerNotificationEnabled' && nextVal) {
      if (typeof Notification === 'undefined') {
        showToast('当前浏览器不支持系统通知，请使用声音提醒。', 'error');
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('未获得浏览器通知权限，请先在系统设置中允许通知。', 'error');
        return;
      }
    }

    try {
      const updated = await settingsRepo.save({[key]: nextVal});
      setSettings(updated);
      showToast('偏好设置已更新。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '更新设置失败', 'error');
    }
  };

  const handleLoadStarterSample = async () => {
    setBusyAction('load_sample');
    try {
      await loadStarterSampleData();
      await loadAll();
      onDataChanged();
      showToast('已导入新手厨房示例食材与食谱，可随时一键清空。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入示例数据失败', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearStarterSample = async () => {
    setBusyAction('clear_sample');
    try {
      await clearStarterSampleData();
      setConfirmClearSample(false);
      await loadAll();
      onDataChanged();
      showToast('已清理示例数据，你的个人记录均已完整保留。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '清理示例数据失败', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCleanOrphanMedia = async () => {
    setBusyAction('clean_media');
    try {
      const result = await cleanupOrphanMedia();
      await loadAll();
      showToast(
        result.removedCount > 0
          ? `已清理 ${result.removedCount} 个冗余文件，释放 ${formatBytes(result.freedBytes)}。`
          : '当前没有可清理的冗余媒体文件。',
        result.removedCount > 0 ? 'success' : 'info',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '清理失败', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportBackup = async () => {
    setBusyAction('export');
    try {
      const json = await exportFullBackupJson();
      const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `made-by-me-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast('完整手账备份已导出到本地文件。');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出备份失败', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyAction('import');
    try {
      const text = await file.text();
      const {restoredItems} = await restoreFullBackupJson(text);
      await loadAll();
      onDataChanged();
      showToast(`已成功恢复备份（含 ${restoredItems} 条核心记录）。`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复备份失败', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddScreenTimeLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(reducedMinsInput);
    if (!Number.isFinite(mins) || mins <= 0 || mins > 720) {
      showToast('请输入 1 到 720 之间的有效分钟数。', 'error');
      return;
    }

    try {
      const log: ScreenTimeLog = {
        id: `stl_${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        reducedMinutes: Math.round(mins),
        note: reducedNoteInput.trim() || '放下手机，专心在厨房做一顿美味',
        updatedAt: new Date().toISOString(),
      };
      await screenTimeRepo.save(log);
      setReducedNoteInput('');
      await loadAll();
      onDataChanged();
      showToast(`已记录少刷手机 ${log.reducedMinutes} 分钟。`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '记录失败', 'error');
    }
  };

  const handleDeleteScreenLog = async (id: string) => {
    try {
      await screenTimeRepo.remove(id);
      await loadAll();
      onDataChanged();
      showToast('已删除该条记录。', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '删除失败', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-[#EFE8DC]" />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !settings) {
    return <ErrorBanner message={error ?? '无法读取设置'} onRetry={loadAll} />;
  }

  const totalReducedMinutes = screenLogs.reduce((acc, item) => acc + item.reducedMinutes, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif-display text-2xl font-semibold text-[#46382F] md:text-3xl">
            设置与数据备份中心
          </h1>
          <p className="mt-1 text-sm text-[#897B6D]">
            所有食谱、食材、照片与手账记录均保存在你的设备本地，可随时完整导出迁移。
          </p>
        </div>
        <PWAInstallButton />
      </div>

      {/* 平板端双栏布局 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 左栏：个人与制作偏好 + 少刷手机手动日志 */}
        <div className="space-y-5">
          <section className="paper-card p-5 md:p-6">
            <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
              手账主人与制作偏好
            </h2>

            <form onSubmit={handleSaveName} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <label className="sr-only" htmlFor="kitchen-owner-name">
                厨房称呼
              </label>
              <input
                id="kitchen-owner-name"
                type="text"
                value={userNameDraft}
                onChange={(e) => setUserNameDraft(e.target.value)}
                maxLength={24}
                placeholder="例如：林夕的小厨房"
                className="min-h-[44px] flex-1 rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 py-2 text-sm text-[#46382F] placeholder:text-[#897B6D]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#80654F] px-5 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                <span>保存称呼</span>
              </button>
            </form>

            <div className="mt-5 divide-y divide-[#E8DED0] border-t border-[#E8DED0]">
              <div className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex items-start gap-3">
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#80654F]" strokeWidth={1.75} />
                  <div>
                    <div className="text-sm font-medium text-[#46382F]">制作模式保持屏幕常亮</div>
                    <div className="text-xs text-[#897B6D]">
                      制作过程中尝试调用系统 Wake Lock，防止看步骤时手机息屏。
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.keepScreenAwakeInCooking}
                  onClick={() => handleToggleSetting('keepScreenAwakeInCooking')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    settings.keepScreenAwakeInCooking ? 'bg-[#80654F]' : 'bg-[#E8DED0]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-[#FFFDF8] transition-transform ${
                      settings.keepScreenAwakeInCooking ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex items-start gap-3">
                  <Volume2 className="mt-0.5 h-5 w-5 shrink-0 text-[#80654F]" strokeWidth={1.75} />
                  <div>
                    <div className="text-sm font-medium text-[#46382F]">计时结束柔和提示音</div>
                    <div className="text-xs text-[#897B6D]">
                      使用温润钟声提示计时结束，不采用刺耳报警声。
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.timerSoundEnabled}
                  onClick={() => handleToggleSetting('timerSoundEnabled')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    settings.timerSoundEnabled ? 'bg-[#80654F]' : 'bg-[#E8DED0]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-[#FFFDF8] transition-transform ${
                      settings.timerSoundEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#80654F]" strokeWidth={1.75} />
                  <div>
                    <div className="text-sm font-medium text-[#46382F]">计时结束系统通知</div>
                    <div className="text-xs text-[#897B6D]">
                      需授权浏览器通知；若手机锁屏休眠，建议搭配系统闹钟使用。
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.timerNotificationEnabled}
                  onClick={() => handleToggleSetting('timerNotificationEnabled')}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    settings.timerNotificationEnabled ? 'bg-[#80654F]' : 'bg-[#E8DED0]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-[#FFFDF8] transition-transform ${
                      settings.timerNotificationEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* 少刷手机手动记录 + 系统专注说明 */}
          <section className="paper-card p-5 md:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                减少刷手机时间记录
              </h2>
              <span className="font-mono-num text-sm font-semibold text-[#80654F]">
                累计 {Math.floor(totalReducedMinutes / 60)}h {totalReducedMinutes % 60}m
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#897B6D]">
              受 iOS 与 Android 系统隐私权限限制，网页与普通应用无法直接读取系统屏幕使用时间，也不会强制锁定你的手机。你可以手动记下每次因下厨而减少刷手机的时间。
            </p>

            <form onSubmit={handleAddScreenTimeLog} className="mt-4 space-y-3">
              <div className="flex gap-2.5">
                <div className="w-28 shrink-0">
                  <label className="mb-1 block text-xs text-[#897B6D]" htmlFor="reduced-mins">
                    时长（分钟）
                  </label>
                  <input
                    id="reduced-mins"
                    type="number"
                    min={1}
                    max={720}
                    value={reducedMinsInput}
                    onChange={(e) => setReducedMinsInput(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3 text-sm text-[#46382F]"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-[#897B6D]" htmlFor="reduced-note">
                    做了什么代替刷手机
                  </label>
                  <input
                    id="reduced-note"
                    type="text"
                    value={reducedNoteInput}
                    onChange={(e) => setReducedNoteInput(e.target.value)}
                    placeholder="例如：揉面、备菜、手冲一杯咖啡"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DED0] bg-[#EFE8DC]/60 px-3.5 text-sm text-[#46382F] placeholder:text-[#897B6D]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E8DED0] bg-[#F7F2E9] px-4 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC]"
              >
                <Plus className="h-4 w-4 text-[#80654F]" />
                <span>记一笔少刷手机时刻</span>
              </button>
            </form>

            {screenLogs.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-[#E8DED0] pt-3">
                {screenLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F2E9]/70 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono-num font-semibold text-[#46382F]">
                        {log.date} · {log.reducedMinutes} 分钟
                      </span>
                      <div className="truncate text-[#897B6D]">{log.note}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteScreenLog(log.id)}
                      aria-label="删除此条少刷手机记录"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#897B6D] hover:bg-[#EFE8DC] hover:text-[#C47861]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 右栏：存储空间管理、示例包开关、整库导入导出 */}
        <div className="space-y-5">
          <section className="paper-card p-5 md:p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <HardDrive className="h-5 w-5 text-[#80654F]" strokeWidth={1.75} />
                <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                  本地存储空间管理
                </h2>
              </div>
              <span className="font-mono-num text-sm font-semibold text-[#46382F]">
                {storage ? formatBytes(storage.totalBytes) : '0 B'}
              </span>
            </div>

            {storage && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                    <div className="text-xs text-[#897B6D]">灵感收藏</div>
                    <div className="font-mono-num mt-1 text-lg font-semibold text-[#46382F]">
                      {storage.recordCounts.inspirations}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                    <div className="text-xs text-[#897B6D]">私人食谱</div>
                    <div className="font-mono-num mt-1 text-lg font-semibold text-[#46382F]">
                      {storage.recordCounts.recipes}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                    <div className="text-xs text-[#897B6D]">在库食材</div>
                    <div className="font-mono-num mt-1 text-lg font-semibold text-[#46382F]">
                      {storage.recordCounts.pantryItems}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/70 p-3">
                    <div className="text-xs text-[#897B6D]">制作日记</div>
                    <div className="font-mono-num mt-1 text-lg font-semibold text-[#46382F]">
                      {storage.recordCounts.cookSessions}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2 rounded-xl border border-[#E8DED0] bg-[#F7F2E9]/50 p-3.5 text-xs text-[#46382F]">
                  <div className="flex justify-between">
                    <span className="text-[#897B6D]">图片与截图占用</span>
                    <span className="font-mono-num font-medium">{formatBytes(storage.imageBytes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#897B6D]">语音笔记占用</span>
                    <span className="font-mono-num font-medium">{formatBytes(storage.audioBytes)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#897B6D]">离线视频占用</span>
                    <span className="font-mono-num font-medium">{formatBytes(storage.videoBytes)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E8DED0] pt-2">
                    <span className="text-[#897B6D]">未被引用的冗余文件</span>
                    <span className="font-mono-num font-medium text-[#80654F]">
                      {storage.orphanMediaCount} 个（{formatBytes(storage.orphanBytes)}）
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleCleanOrphanMedia}
                  className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC] disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4 text-[#80654F]" />
                  <span>清理未引用的冗余媒体文件</span>
                </button>
              </>
            )}
          </section>

          {/* 新手示例厨房数据开关 */}
          <section className="paper-card p-5 md:p-6">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-[#80654F]" strokeWidth={1.75} />
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                新手厨房示例包
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#897B6D]">
              如果你想先体验完整的食材临期提醒与食谱对比，可以导入一份包含 6 种基础食材与 2 道甜品/饮品食谱的示例包（不会虚构任何完成记录或统计数字），随时可一键清理。
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
              {!settings.starterPackLoaded ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleLoadStarterSample}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-4 py-2 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
                >
                  <Database className="h-4 w-4" />
                  <span>导入新手示例食材与食谱</span>
                </button>
              ) : !confirmClearSample ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmClearSample(true)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C47861]/50 bg-[#FFFDF8] px-4 py-2 text-sm font-medium text-[#C47861] hover:bg-[#C47861]/10"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>清空示例数据（保留个人记录）</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearStarterSample}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#C47861] px-4 py-2 text-sm font-medium text-[#FFFDF8]"
                  >
                    确认仅清空示例
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearSample(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8DED0] px-4 py-2 text-sm font-medium text-[#46382F]"
                  >
                    取消
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 数据备份与迁移 */}
          <section className="paper-card p-5 md:p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#6F7C5E]" strokeWidth={1.75} />
              <h2 className="font-serif-display text-lg font-semibold text-[#46382F]">
                完整手账备份与恢复
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#897B6D]">
              导出的 JSON 文件包含全部灵感、食谱、食材、日记、技能树以及离线图片/音频资产。建议定期备份到 iCloud Drive、网盘或电脑硬盘，架构同时已预留未来云端同步扩展接口。
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleExportBackup}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#80654F] px-4 py-2.5 text-sm font-medium text-[#FFFDF8] hover:bg-[#6E5643] disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                <span>导出完整备份 (.json)</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#E8DED0] bg-[#FFFDF8] px-4 py-2.5 text-sm font-medium text-[#46382F] hover:bg-[#EFE8DC] disabled:opacity-50"
              >
                <Upload className="h-4 w-4 text-[#80654F]" />
                <span>从备份文件恢复</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
