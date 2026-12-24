import * as SQLite from 'expo-sqlite';
import schema from './schema';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const ZIKR_AR: Record<string, string> = {
  'Morning adhkar': 'أذكار الصباح',
  'Evening adhkar': 'أذكار المساء',
  SubhanAllah: 'سُبْحَانَ اللّٰه',
  Alhamdulillah: 'الْحَمْدُ لِلّٰه',
  'Allahu Akbar': 'اللّٰهُ أَكْبَر',
  Istighfar: 'أَسْتَغْفِرُ اللّٰه',
  Durood: 'اللّٰهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّد',
};

// One shared setup: everything that starts at the same moment waits for the same promise,
// so a brand-new install never sets up the database twice at once.
export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const d = await SQLite.openDatabaseAsync('muhasabah.db');
      await d.execAsync(schema);
      await migrate(d);
      await seed(d);
      return d;
    })().catch(e => { dbPromise = null; throw e; });
  }
  return dbPromise;
}

async function migrate(d: SQLite.SQLiteDatabase) {
  // v2: custom Arabic text per zikr item
  try { await d.execAsync('ALTER TABLE zikr_item ADD COLUMN arabic TEXT'); } catch {}
  // v3: evening muhasabah check-ins
  await d.execAsync(`CREATE TABLE IF NOT EXISTS checkin (
    date TEXT PRIMARY KEY, rating INTEGER, well TEXT, improve TEXT, intention TEXT, updated_at INTEGER NOT NULL)`);
  // v4: qada (missed prayers to make up)
  await d.execAsync(`
    CREATE TABLE IF NOT EXISTS qada (prayer TEXT PRIMARY KEY, owed INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS qada_log (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL,
      prayer TEXT NOT NULL, delta INTEGER NOT NULL, source TEXT NOT NULL, at INTEGER NOT NULL);
    INSERT OR IGNORE INTO qada (prayer, owed) VALUES ('fajr',0),('dhuhr',0),('asr',0),('maghrib',0),('isha',0);`);
  // v5: Qur'an reader progress (one row per ayah read, with the time) and per-dhikr morning/evening counts
  await d.execAsync(`
    CREATE TABLE IF NOT EXISTS quran_read (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL,
      surah INTEGER NOT NULL, ayah INTEGER NOT NULL, read_at INTEGER NOT NULL, UNIQUE (date, surah, ayah));
    CREATE TABLE IF NOT EXISTS adhkar_log (date TEXT NOT NULL, period TEXT NOT NULL, item_id INTEGER NOT NULL,
      count INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY (date, period, item_id));`);
  for (const [name, ar] of Object.entries(ZIKR_AR)) {
    await d.runAsync('UPDATE zikr_item SET arabic=? WHERE name=? AND arabic IS NULL', [ar, name]);
  }
}

async function seed(d: SQLite.SQLiteDatabase) {
  const row = await d.getFirstAsync<{ c: number }>('SELECT COUNT(*) c FROM zikr_item');
  if (row && row.c > 0) return;

  const zikr: [string, string, number][] = [
    ['Morning adhkar', 'morning', 1],
    ['Evening adhkar', 'evening', 1],
    ['SubhanAllah', 'tasbeeh', 33],
    ['Alhamdulillah', 'tasbeeh', 33],
    ['Allahu Akbar', 'tasbeeh', 34],
    ['Istighfar', 'istighfar', 100],
    ['Durood', 'durood', 100],
  ];
  for (const [name, kind, target] of zikr) {
    await d.runAsync(
      'INSERT INTO zikr_item (name, kind, target, arabic) VALUES (?,?,?,?)',
      [name, kind, target, ZIKR_AR[name] ?? null]
    );
  }

  const cats: [string, string][] = [
    ['sawaab', 'Charity'], ['sawaab', 'Quran reading'], ['sawaab', 'Helping others'],
    ['sawaab', 'Fasting'], ['sawaab', 'Family kindness'],
    ['gunah', 'Backbiting'], ['gunah', 'Anger'], ['gunah', 'Screen time / gaze'],
    ['gunah', 'Missed commitments'],
  ];
  for (const [type, name] of cats) {
    await d.runAsync('INSERT OR IGNORE INTO category (type, name) VALUES (?,?)', [type, name]);
  }
}

// local date (not UTC) so late-night / early-morning logs land on the right day
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export async function setPrayer(prayer: string, status: string, date = today()) {
  const d = await getDb();
  await d.runAsync(
    `INSERT INTO prayer_log (date, prayer, status, logged_at) VALUES (?,?,?,?)
     ON CONFLICT(date, prayer) DO UPDATE SET status=excluded.status, logged_at=excluded.logged_at`,
    [date, prayer, status, Date.now()]
  );
}

export async function bumpZikr(itemId: number, by = 1, date = today()) {
  const d = await getDb();
  await d.runAsync(
    `INSERT INTO zikr_log (item_id, date, count) VALUES (?,?,?)
     ON CONFLICT(item_id, date) DO UPDATE SET count = count + excluded.count`,
    [itemId, date, by]
  );
}

export async function rangeData(start: string, end: string) {
  const d = await getDb();
  const q = (t: string) =>
    d.getAllAsync<any>(`SELECT * FROM ${t} WHERE date BETWEEN ? AND ?`, [start, end]);
  const [prayers, zikr, sawaab, gunah] = await Promise.all(
    ['prayer_log', 'zikr_log', 'sawaab_log', 'gunah_log'].map(q)
  );
  return { prayers, zikr, sawaab, gunah };
}
