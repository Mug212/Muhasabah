import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { getSetting, setSetting } from './settings';
import { dateKey } from './dates';
import { Coords, Cfg, compute, loadCfg } from './prayerTimes';
import { schedulePrayerAlerts } from './prayerNotify';

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

export function usePrayerTimes() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [cfg, setCfg] = useState<Cfg>({ method: 'MuslimWorldLeague', madhab: 'standard' });
  const [place, setPlace] = useState('');
  const [status, setStatus] = useState<'loading' | 'ok' | 'denied' | 'error'>('loading');
  const [dayKey, setDayKey] = useState(dateKey());

  const reload = useCallback(async () => {
    setCfg(await loadCfg());
    setDayKey(dateKey());
  }, []);

  const locate = useCallback(async (prompt = true) => {
    // show cached location straight away
    const lat = await getSetting('lat');
    const lng = await getSetting('lng');
    if (lat && lng) {
      setCoords(prev => prev ?? { lat: +lat, lng: +lng });
      setPlace(await getSetting('place'));
      setStatus('ok');
    }
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted' && prompt) perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') { if (!lat) setStatus('denied'); return; }

      const pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000);
      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      // only treat it as a new place if it moved about 2 km or more
      setCoords(prev => (prev && Math.abs(prev.lat - c.lat) < 0.02 && Math.abs(prev.lng - c.lng) < 0.02 ? prev : c));
      setStatus('ok');
      await setSetting('lat', String(c.lat));
      await setSetting('lng', String(c.lng));
      try {
        const r = await Location.reverseGeocodeAsync({ latitude: c.lat, longitude: c.lng });
        const a = r[0];
        const name = [a?.city || a?.subregion || a?.district, a?.region].filter(Boolean).join(', ');
        if (name) { setPlace(name); await setSetting('place', name); }
      } catch {}
    } catch {
      if (!lat) setStatus('error');
    }
  }, []);

  useEffect(() => {
    (async () => { setCfg(await loadCfg()); await locate(true); })();
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') { locate(false); reload(); }
    });
    return () => sub.remove();
  }, []);

  const today = useMemo(() => (coords ? compute(coords, new Date(), cfg) : null), [coords, cfg, dayKey]);
  const tomorrow = useMemo(() => {
    if (!coords) return null;
    const d = new Date(); d.setDate(d.getDate() + 1);
    return compute(coords, d, cfg);
  }, [coords, cfg, dayKey]);

  // (re)schedule alerts when place, method or day changes
  useEffect(() => { if (coords) schedulePrayerAlerts(coords, cfg); }, [coords, cfg, dayKey]);
  const reschedule = useCallback(() => { if (coords) schedulePrayerAlerts(coords, cfg); }, [coords, cfg]);

  return { coords, place, status, cfg, today, tomorrow, dayKey, locate, reload, reschedule };
}