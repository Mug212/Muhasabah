import { useCallback, useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { usePrayerStore } from './prayerStore';
import { compute } from './prayerTimes';
import { schedulePrayerAlerts } from './prayerNotify';

// Call once in App: finds the location, refreshes it when the app comes back, and keeps alerts scheduled.
export function usePrayerBootstrap(active: boolean) {
  const coords = usePrayerStore(s => s.coords);
  const cfg = usePrayerStore(s => s.cfg);
  const dayKey = usePrayerStore(s => s.dayKey);

  useEffect(() => {
    if (!active) return;
    usePrayerStore.getState().init();
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') {
        const s = usePrayerStore.getState();
        s.locate(false);
        s.reload();
      }
    });
    return () => sub.remove();
  }, [active]);

  useEffect(() => {
    if (active && coords) schedulePrayerAlerts(coords, cfg).catch(() => {});
  }, [active, coords, cfg, dayKey]);
}

// Used by screens. Every screen now shares the same location and settings.
export function usePrayerTimes() {
  const { coords, place, status, blocked, busy, cfg, dayKey, locate, reload } = usePrayerStore();

  const today = useMemo(() => (coords ? compute(coords, new Date(), cfg) : null), [coords, cfg, dayKey]);
  const tomorrow = useMemo(() => {
    if (!coords) return null;
    const d = new Date(); d.setDate(d.getDate() + 1);
    return compute(coords, d, cfg);
  }, [coords, cfg, dayKey]);

  const reschedule = useCallback(() => {
    const s = usePrayerStore.getState();
    if (s.coords) schedulePrayerAlerts(s.coords, s.cfg).catch(() => {});
  }, []);

  return { coords, place, status, blocked, busy, cfg, today, tomorrow, dayKey, locate, reload, reschedule };
}
