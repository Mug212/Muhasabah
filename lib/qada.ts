import { getDb } from '../db';
import { getSetting } from './settings';
import { dateKey } from './dates';

export const QKEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export async function getOwed(): Promise<Record<string, number>> {
  const d = await getDb();
  const rows = await d.getAllAsync<{ prayer: string; owed: number }>('SELECT prayer,owed FROM qada');
  const m: Record<string, number> = {};
  QKEYS.forEach(k => { m[k] = 0; });
  rows.forEach(r => { m[r.prayer] = r.owed; });
  return m;
}

// source: 'prayed' (made one up), 'manual', 'bulk', 'missed' (auto), 'undo' (auto)
export async function adjustQada(prayer: string, delta: number, source: string) {
  const d = await getDb();
  const row = await d.getFirstAsync<{ owed: number }>('SELECT owed FROM qada WHERE prayer=?', [prayer]);
  const cur = row?.owed ?? 0;
  const next = Math.max(0, cur + delta);
  const applied = next - cur;
  if (applied === 0) return 0;
  await d.runAsync(
    'INSERT INTO qada (prayer,owed) VALUES (?,?) ON CONFLICT(prayer) DO UPDATE SET owed=excluded.owed',
    [prayer, next]);
  await d.runAsync('INSERT INTO qada_log (date,prayer,delta,source,at) VALUES (?,?,?,?,?)',
    [dateKey(), prayer, applied, source, Date.now()]);
  return applied;
}

export async function addToAll(n: number) {
  for (const k of QKEYS) await adjustQada(k, n, 'bulk');
}

const daysAgo = (n: number) => { const x = new Date(); x.setDate(x.getDate() - n); return dateKey(x); };

export async function qadaStats() {
  const d = await getDb();
  const sum = async (extra = '', args: any[] = []) =>
    (await d.getFirstAsync<{ c: number }>(
      `SELECT COALESCE(-SUM(delta),0) c FROM qada_log WHERE source='prayed' ${extra}`, args))?.c ?? 0;
  return {
    madeAll: await sum(),
    made7: await sum('AND date>=?', [daysAgo(6)]),
    made30: await sum('AND date>=?', [daysAgo(29)]),
  };
}

export async function madeUpBetween(start: string, end: string) {
  const d = await getDb();
  return (await d.getFirstAsync<{ c: number }>(
    `SELECT COALESCE(-SUM(delta),0) c FROM qada_log WHERE source='prayed' AND date BETWEEN ? AND ?`,
    [start, end]))?.c ?? 0;
}

export async function recentLog(n = 6) {
  const d = await getDb();
  return d.getAllAsync<{ date: string; prayer: string; delta: number; source: string }>(
    'SELECT date,prayer,delta,source FROM qada_log ORDER BY id DESC LIMIT ?', [n]);
}

// Called when a prayer's status changes on Home: Missed adds one to qada, un-marking removes it
export async function syncQadaOnStatus(prev: string | undefined, next: string, prayer: string) {
  if ((await getSetting('qada_auto', '1')) !== '1') return;
  const was = prev === 'missed', now = next === 'missed';
  if (!was && now) await adjustQada(prayer, 1, 'missed');
  if (was && !now) await adjustQada(prayer, -1, 'undo');
}
