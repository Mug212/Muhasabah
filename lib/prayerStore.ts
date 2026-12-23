import { create } from 'zustand';
import * as Location from 'expo-location';
import { getSetting, setSetting } from './settings';
import { dateKey } from './dates';
import { Coords, Cfg, loadCfg } from './prayerTimes';

export type LocateResult = 'ok' | 'denied' | 'blocked' | 'gps_off' | 'error';

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

// 1) the phone's own geocoder, 2) a free online lookup (some phones have no geocoder), 3) plain coordinates
async function placeName(c: Coords): Promise<string> {
  try {
    const r = await withTimeout(Location.reverseGeocodeAsync({ latitude: c.lat, longitude: c.lng }), 8000);
    const a = r[0];
    const n = [a?.city || a?.subregion || a?.district, a?.region].filter(Boolean).join(', ');
    if (n) return n;
  } catch {}
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${c.lat}&longitude=${c.lng}&localityLanguage=en`,
      { signal: ctrl.signal });
    clearTimeout(t);
    const j = await res.json();
    const n = [j.city || j.locality, j.principalSubdivision].filter(Boolean).join(', ');
    if (n) return n;
  } catch {}
  return `${c.lat.toFixed(2)}°, ${c.lng.toFixed(2)}°`;
}

type S = {
  coords: Coords | null; place: string;
  status: 'loading' | 'ok' | 'denied' | 'error';
  blocked: boolean; busy: boolean;
  cfg: Cfg; dayKey: string;
  init: () => Promise<void>;
  locate: (prompt?: boolean) => Promise<LocateResult>;
  reload: () => Promise<void>;
};

let inflight: Promise<LocateResult> | null = null;

export const usePrayerStore = create<S>((set, get) => {
  const run = async (prompt: boolean): Promise<LocateResult> => {
    set({ busy: true });
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted' && prompt && perm.canAskAgain) {
        perm = await Location.requestForegroundPermissionsAsync();
      }
      if (perm.status !== 'granted') {
        if (!get().coords) set({ status: 'denied' });
        const blocked = !perm.canAskAgain;
        set({ blocked });
        return blocked ? 'blocked' : 'denied';
      }
      set({ blocked: false });

      if (!(await Location.hasServicesEnabledAsync())) {
        if (!get().coords) set({ status: 'error' });
        return 'gps_off';
      }

      let pos: Location.LocationObject | null = null;
      try { pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000); } catch {}
      if (!pos) { try { pos = await Location.getLastKnownPositionAsync(); } catch {} }
      if (!pos) {
        if (!get().coords) set({ status: 'error' });
        return 'error';
      }

      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const prev = get().coords;
      // treat it as a new place only if it moved about 2 km or more
      const moved = !prev || Math.abs(prev.lat - c.lat) >= 0.02 || Math.abs(prev.lng - c.lng) >= 0.02;
      if (moved) set({ coords: c });
      set({ status: 'ok' });
      await setSetting('lat', String((moved ? c : prev!).lat));
      await setSetting('lng', String((moved ? c : prev!).lng));

      const name = await placeName(moved ? c : prev!);
      set({ place: name });
      await setSetting('place', name);
      return 'ok';
    } catch {
      if (!get().coords) set({ status: 'error' });
      return 'error';
    } finally {
      set({ busy: false });
    }
  };

  return {
    coords: null, place: '', status: 'loading', blocked: false, busy: false,
    cfg: { method: 'MuslimWorldLeague', madhab: 'standard' }, dayKey: dateKey(),

    init: async () => {
      set({ cfg: await loadCfg() });
      const lat = await getSetting('lat');
      const lng = await getSetting('lng');
      if (lat && lng) {
        const cached = await getSetting('place');
        set({ coords: { lat: +lat, lng: +lng }, place: cached || `${(+lat).toFixed(2)}°, ${(+lng).toFixed(2)}°`, status: 'ok' });
      }
      await get().locate(true);
    },

    locate: (prompt = true) => {
      if (!inflight) inflight = run(prompt).finally(() => { inflight = null; });
      return inflight;
    },

    reload: async () => {
      const c = await loadCfg();
      const cur = get().cfg;
      set({ cfg: c.method === cur.method && c.madhab === cur.madhab ? cur : c, dayKey: dateKey() });
    },
  };
});
