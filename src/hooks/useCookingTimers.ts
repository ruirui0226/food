import {useCallback, useEffect, useRef, useState} from 'react';

export interface KitchenTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  targetEndTime?: number; // epoch ms when running
  isFinished: boolean;
}

const TIMERS_STORAGE_KEY = 'made_by_me_active_timers_v1';

function playSoftKitchenChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 warm chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);

      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.22 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.9);
    });
  } catch {
    // Ignore audio context blocks
  }
}

function sendTimerNotification(label: string) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    new Notification('Made by Me · 厨房计时结束', {
      body: `「${label}」计时已完成，请留意炉灶或烤箱状态。`,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // Ignore notification failure in restricted environments
  }
}

export function formatTimerSeconds(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useCookingTimers(soundEnabled: boolean, notificationEnabled: boolean) {
  const [timers, setTimers] = useState<KitchenTimer[]>(() => {
    try {
      const raw = localStorage.getItem(TIMERS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as KitchenTimer[];
      const now = Date.now();
      return parsed.map((t) => {
        if (t.isRunning && t.targetEndTime) {
          const rem = Math.max(0, Math.ceil((t.targetEndTime - now) / 1000));
          return {
            ...t,
            remainingSeconds: rem,
            isRunning: rem > 0,
            isFinished: rem === 0,
            targetEndTime: rem > 0 ? t.targetEndTime : undefined,
          };
        }
        return t;
      });
    } catch {
      return [];
    }
  });

  const alertedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // Ignore storage quota errors
    }
  }, [timers]);

  useEffect(() => {
    const hasRunning = timers.some((t) => t.isRunning);
    if (!hasRunning) return;

    const id = window.setInterval(() => {
      const now = Date.now();
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.isRunning || !t.targetEndTime) return t;
          const rem = Math.max(0, Math.ceil((t.targetEndTime - now) / 1000));
          if (rem === 0 && !t.isFinished) {
            if (!alertedIdsRef.current.has(t.id)) {
              alertedIdsRef.current.add(t.id);
              if (soundEnabled) playSoftKitchenChime();
              if (notificationEnabled) sendTimerNotification(t.label);
            }
            return {
              ...t,
              remainingSeconds: 0,
              isRunning: false,
              isFinished: true,
              targetEndTime: undefined,
            };
          }
          return {...t, remainingSeconds: rem};
        }),
      );
    }, 500);

    return () => window.clearInterval(id);
  }, [timers, soundEnabled, notificationEnabled]);

  const addTimer = useCallback((label: string, totalSeconds: number, autoStart = true) => {
    const safeSec = Math.max(5, Math.round(totalSeconds));
    const id = `tm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const newTimer: KitchenTimer = {
      id,
      label: label.trim() || '厨房计时',
      totalSeconds: safeSec,
      remainingSeconds: safeSec,
      isRunning: autoStart,
      targetEndTime: autoStart ? now + safeSec * 1000 : undefined,
      isFinished: false,
    };
    setTimers((prev) => [newTimer, ...prev]);
    return newTimer;
  }, []);

  const toggleTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.isRunning) {
          const rem = t.targetEndTime
            ? Math.max(0, Math.ceil((t.targetEndTime - Date.now()) / 1000))
            : t.remainingSeconds;
          return {
            ...t,
            isRunning: false,
            remainingSeconds: rem,
            targetEndTime: undefined,
          };
        }
        const rem = t.remainingSeconds > 0 ? t.remainingSeconds : t.totalSeconds;
        alertedIdsRef.current.delete(id);
        return {
          ...t,
          remainingSeconds: rem,
          isRunning: true,
          isFinished: false,
          targetEndTime: Date.now() + rem * 1000,
        };
      }),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    alertedIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              remainingSeconds: t.totalSeconds,
              isRunning: false,
              isFinished: false,
              targetEndTime: undefined,
            }
          : t,
      ),
    );
  }, []);

  const addExtraMinute = useCallback((id: string) => {
    alertedIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nextRem = t.remainingSeconds + 60;
        const nextTotal = Math.max(t.totalSeconds, nextRem);
        return {
          ...t,
          totalSeconds: nextTotal,
          remainingSeconds: nextRem,
          isFinished: false,
          targetEndTime: t.isRunning ? Date.now() + nextRem * 1000 : undefined,
        };
      }),
    );
  }, []);

  const removeTimer = useCallback((id: string) => {
    alertedIdsRef.current.delete(id);
    setTimers((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissFinished = useCallback((id: string) => {
    alertedIdsRef.current.delete(id);
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id ? {...t, isFinished: false, remainingSeconds: t.totalSeconds} : t,
      ),
    );
  }, []);

  return {
    timers,
    addTimer,
    toggleTimer,
    resetTimer,
    addExtraMinute,
    removeTimer,
    dismissFinished,
  };
}

export function useScreenWakeLock(enabled: boolean) {
  const [isActive, setIsActive] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    const wakeLockApi = (navigator as unknown as {
      wakeLock?: {request: (type: 'screen') => Promise<{release: () => Promise<void>}>};
    }).wakeLock;
    setSupported(Boolean(wakeLockApi));
    if (!enabled || !wakeLockApi) {
      setIsActive(false);
      return;
    }

    let sentinel: {release: () => Promise<void>} | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        sentinel = await wakeLockApi.request('screen');
        if (!cancelled) setIsActive(true);
      } catch {
        if (!cancelled) setIsActive(false);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && enabled) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
      setIsActive(false);
    };
  }, [enabled]);

  return {isActive, supported};
}
