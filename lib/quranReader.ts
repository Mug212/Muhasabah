import { getDb, today } from '../db';
import { getSetting, setSetting } from './settings';
import { SURAHS } from '../data/quran';
import { markQuranRead } from './quran';

export type Pos = { s: number; a: number };

export async function getPos(): Promise<Pos> {
  try {
    const p = JSON.parse(await getSetting('qpos', ''));
    if (p?.s >= 1 && p.s <= 114 && p.a >= 1 && p.a <= SURAHS[p.s - 1].count) return p;
  } catch {}
  return { s: 1, a: 1 };
}
export const savePos = (p: Pos) => setSetting('qpos', JSON.stringify(p));

export function nextPos(p: Pos): Pos {
  if (p.a < SURAHS[p.s - 1].count) return { s: p.s, a: p.a + 1 };
  return { s: p.s === 114 ? 1 : p.s + 1, a: 1 };
}
export function prevPos(p: Pos): Pos {
  if (p.a > 1) return { s: p.s, a: p.a - 1 };
  const s = p.s === 1 ? 114 : p.s - 1;
  return { s, a: SURAHS[s - 1].count };
}

export async function readTime(p: Pos, date = today()): Promise<number | null> {
  const d = await getDb();
  const r = await d.getFirstAsync<{ read_at: number }>('SELECT read_at FROM quran_read WHERE date=? AND surah=? AND ayah=?', [date, p.s, p.a]);
  return r?.read_at ?? null;
}

export async function todayAyahs(date = today()): Promise<number> {
  const d = await getDb();
  const r = await d.getFirstAsync<{ c: number }>('SELECT COUNT(*) c FROM quran_read WHERE date=?', [date]);
  return r?.c ?? 0;
}

// Marks one ayah as read now (date and time saved). The first ayah of the day also saves the
// "Read Qur'an" good deed.
export async function markAyah(p: Pos) {
  const d = await getDb();
  const date = today();
  await d.runAsync('INSERT OR IGNORE INTO quran_read (date,surah,ayah,read_at) VALUES (?,?,?,?)', [date, p.s, p.a, Date.now()]);
  await markQuranRead(date).catch(() => {});
}
