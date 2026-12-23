import { getDb } from '../db';

export const TABLES = [
  'prayer_log', 'zikr_item', 'zikr_log', 'category', 'sawaab_log', 'gunah_log',
  'checkin', 'qada', 'qada_log', 'quran_read', 'adhkar_log', 'setting',
];
const DELETE_ORDER = ['zikr_log', 'sawaab_log', 'gunah_log', 'prayer_log', 'checkin', 'qada_log', 'qada', 'quran_read', 'adhkar_log', 'setting', 'category', 'zikr_item'];
const INSERT_ORDER = ['category', 'zikr_item', 'zikr_log', 'prayer_log', 'sawaab_log', 'gunah_log', 'checkin', 'qada', 'qada_log', 'quran_read', 'adhkar_log', 'setting'];

export type Parsed = { data: Record<string, any[]>; counts: Record<string, number> };

export function parseBackup(text: string): ({ ok: true } & Parsed) | { ok: false; error: string } {
  let obj: any;
  try { obj = JSON.parse(text.trim()); }
  catch { return { ok: false, error: "That doesn't look like a Muhasabah backup. Copy the whole backup text and try again." }; }
  if (!obj || obj.app !== 'muhasabah' || typeof obj.data !== 'object' || !obj.data) {
    return { ok: false, error: 'This is not a Muhasabah backup.' };
  }
  const data: Record<string, any[]> = {};
  const counts: Record<string, number> = {};
  for (const t of TABLES) {
    if (Array.isArray(obj.data[t])) { data[t] = obj.data[t]; counts[t] = obj.data[t].length; }
  }
  if (!Object.keys(data).length) return { ok: false, error: 'This backup has no data in it.' };
  return { ok: true, data, counts };
}

// Replaces the tables found in the backup. All or nothing: if anything fails, nothing changes.
export async function restoreBackup(data: Record<string, any[]>) {
  const db = await getDb();
  const cols: Record<string, string[]> = {};
  for (const t of Object.keys(data)) {
    const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`);
    cols[t] = info.map(i => i.name);
  }
  await db.withTransactionAsync(async () => {
    for (const t of DELETE_ORDER) if (data[t]) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of INSERT_ORDER) {
      if (!data[t]) continue;
      for (const row of data[t]) {
        const keys = Object.keys(row).filter(k => cols[t].includes(k));
        if (!keys.length) continue;
        await db.runAsync(
          `INSERT OR REPLACE INTO ${t} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
          keys.map(k => row[k]));
      }
    }
  });
}
