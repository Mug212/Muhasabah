export default `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS prayer_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,                       -- YYYY-MM-DD (Gregorian; Hijri derived at display)
  prayer TEXT NOT NULL CHECK (prayer IN ('fajr','dhuhr','asr','maghrib','isha','witr','sunnah','nafl')),
  status TEXT NOT NULL CHECK (status IN ('on_time','late','missed','jamaah')),
  note TEXT,
  logged_at INTEGER NOT NULL,
  UNIQUE (date, prayer)
);

CREATE TABLE IF NOT EXISTS zikr_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('morning','evening','tasbeeh','istighfar','durood','custom')),
  target INTEGER NOT NULL DEFAULT 33,
  archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS zikr_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES zikr_item(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  UNIQUE (item_id, date)
);

CREATE TABLE IF NOT EXISTS category (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('sawaab','gunah')),
  name TEXT NOT NULL,
  UNIQUE (type, name)
);

CREATE TABLE IF NOT EXISTS sawaab_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  category_id INTEGER REFERENCES category(id),
  title TEXT NOT NULL,
  note TEXT,
  logged_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gunah_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  category_id INTEGER REFERENCES category(id),
  note TEXT,                                -- sensitive: encrypt at rest (see lib/privacy.ts)
  istighfar_made INTEGER NOT NULL DEFAULT 0,
  logged_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS report (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period TEXT NOT NULL CHECK (period IN ('day','week','month','year')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (period, start_date)
);

CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE INDEX IF NOT EXISTS idx_prayer_date ON prayer_log(date);
CREATE INDEX IF NOT EXISTS idx_sawaab_date ON sawaab_log(date);
CREATE INDEX IF NOT EXISTS idx_gunah_date  ON gunah_log(date);
CREATE INDEX IF NOT EXISTS idx_zikr_date   ON zikr_log(date);
`;