import { getDb } from '../db';
import { getSetting } from './settings';
import { compute, loadCfg } from './prayerTimes';
import { dateKey, parseKey } from './dates';
import { SURAHS } from '../data/quran';

export type Detail = {
  prayers: { date: string; prayer: string; status: string; logged_at: number }[];
  zikr: { date: string; name: string; target: number; count: number }[];
  sawaab: { date: string; title: string; note: string | null; logged_at: number; cat: string | null }[];
  gunah: { date: string; note: string | null; istighfar_made: number; logged_at: number; cat: string | null }[];
  checkins: { date: string; rating: number | null; well: string; improve: string; intention: string }[];
  qadaMade: number | null;
  owed: number | null;
  due: Record<string, Record<string, Date>>;
  place: string;
  quran: { date: string; surah: string; from: number; to: number; count: number; start: number; end: number }[];
  quranAyahs: number;
};


// Qur'an reading: consecutive ayahs of one surah read the same day are joined into one line
export async function loadQuranRanges(start: string, end: string) {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string; surah: number; ayah: number; read_at: number }>(
    'SELECT date,surah,ayah,read_at FROM quran_read WHERE date BETWEEN ? AND ? ORDER BY read_at', [start, end]);
  const ranges: Detail['quran'] = [];
  for (const x of rows) {
    const last = ranges[ranges.length - 1];
    const name = `${SURAHS[x.surah - 1].tr} (${x.surah})`;
    if (last && last.date === x.date && last.surah === name && x.ayah === last.to + 1) {
      last.to = x.ayah; last.count++; last.end = x.read_at;
    } else {
      ranges.push({ date: x.date, surah: name, from: x.ayah, to: x.ayah, count: 1, start: x.read_at, end: x.read_at });
    }
  }
  return { ranges, total: rows.length };
}

// Pulls every row for the period so the PDF can show what happened on each day.
// When `hide` is true, private data (awareness, reflections, qada) is never even loaded.
export async function loadDetail(start: string, end: string, hide: boolean): Promise<Detail> {
  const db = await getDb();
  const r = [start, end];

  const prayers = await db.getAllAsync<any>(
    `SELECT date,prayer,status,logged_at FROM prayer_log
     WHERE date BETWEEN ? AND ? AND prayer IN ('fajr','dhuhr','asr','maghrib','isha')`, r);
  const zikr = await db.getAllAsync<any>(
    `SELECT l.date,i.name,i.target,l.count FROM zikr_log l JOIN zikr_item i ON i.id=l.item_id
     WHERE l.date BETWEEN ? AND ? AND l.count>0 ORDER BY l.date,i.id`, r);
  const sawaab = await db.getAllAsync<any>(
    `SELECT s.date,s.title,s.note,s.logged_at,c.name cat FROM sawaab_log s
     LEFT JOIN category c ON c.id=s.category_id WHERE s.date BETWEEN ? AND ? ORDER BY s.date,s.logged_at`, r);

  let gunah: any[] = [], checkins: any[] = [];
  let qadaMade: number | null = null, owed: number | null = null;
  if (!hide) {
    gunah = await db.getAllAsync<any>(
      `SELECT g.date,g.note,g.istighfar_made,g.logged_at,c.name cat FROM gunah_log g
       LEFT JOIN category c ON c.id=g.category_id WHERE g.date BETWEEN ? AND ? ORDER BY g.date,g.logged_at`, r);
    try {
      checkins = await db.getAllAsync<any>(
        'SELECT date,rating,well,improve,intention FROM checkin WHERE date BETWEEN ? AND ? ORDER BY date', r);
    } catch {}
    try {
      qadaMade = (await db.getFirstAsync<{ c: number }>(
        `SELECT COALESCE(-SUM(delta),0) c FROM qada_log WHERE source='prayed' AND date BETWEEN ? AND ?`, r))?.c ?? 0;
      owed = (await db.getFirstAsync<{ c: number }>('SELECT COALESCE(SUM(owed),0) c FROM qada'))?.c ?? 0;
    } catch {}
  }

  // scheduled prayer times for each day (only for periods up to about two months)
  const due: Record<string, Record<string, Date>> = {};
  const lat = await getSetting('lat');
  const lng = await getSetting('lng');
  const place = await getSetting('place');
  const tk = dateKey();
  const last = end < tk ? end : tk;
  const n = Math.round((+parseKey(last) - +parseKey(start)) / 86400000) + 1;
  if (lat && lng && n > 0 && n <= 62) {
    const cfg = await loadCfg();
    const c = { lat: +lat, lng: +lng };
    for (const d = parseKey(start); dateKey(d) <= last; d.setDate(d.getDate() + 1)) {
      const t = compute(c, d, cfg);
      due[dateKey(d)] = { fajr: t.fajr, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
    }
  }

  const { ranges: quran, total: quranAyahs } = await loadQuranRanges(start, end);
  return { prayers, zikr, sawaab, gunah, checkins, qadaMade, owed, due, place, quran, quranAyahs };
}
