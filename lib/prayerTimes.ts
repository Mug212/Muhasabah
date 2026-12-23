import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from 'adhan';
import { getSetting } from './settings';

export const KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type Key = (typeof KEYS)[number];
export const NAMES: Record<Key, { en: string; ar: string }> = {
  fajr: { en: 'Fajr', ar: 'الفجر' },
  dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ar: 'العشاء' },
};

export type Coords = { lat: number; lng: number };
export type Cfg = { method: string; madhab: 'standard' | 'hanafi' };
export type Day = Record<Key | 'sunrise', Date>;

export const METHODS = [
  { key: 'MuslimWorldLeague', label: 'Muslim World League' },
  { key: 'Karachi', label: 'Karachi' },
  { key: 'UmmAlQura', label: 'Umm al-Qura' },
  { key: 'Egyptian', label: 'Egyptian' },
  { key: 'NorthAmerica', label: 'North America' },
  { key: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
  { key: 'Dubai', label: 'Dubai' },
  { key: 'Qatar', label: 'Qatar' },
  { key: 'Kuwait', label: 'Kuwait' },
  { key: 'Singapore', label: 'Singapore' },
  { key: 'Turkey', label: 'Turkey' },
  { key: 'Tehran', label: 'Tehran' },
];

export async function loadCfg(): Promise<Cfg> {
  return {
    method: await getSetting('pt_method', 'MuslimWorldLeague'),
    madhab: (await getSetting('pt_madhab', 'standard')) as Cfg['madhab'],
  };
}

export function compute(c: Coords, date: Date, cfg: Cfg): Day {
  const make = (CalculationMethod as any)[cfg.method] ?? CalculationMethod.MuslimWorldLeague;
  const params = make();
  params.madhab = cfg.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const p = new PrayerTimes(new Coordinates(c.lat, c.lng), date, params);
  return { fajr: p.fajr, sunrise: p.sunrise, dhuhr: p.dhuhr, asr: p.asr, maghrib: p.maghrib, isha: p.isha };
}

export const fmtTime = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function nextOf(today: Day, tomorrow: Day, now: number): { key: Key; time: Date } {
  for (const k of KEYS) if (today[k].getTime() > now) return { key: k, time: today[k] };
  return { key: 'fajr', time: tomorrow.fajr };
}
