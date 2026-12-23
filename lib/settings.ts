import { getDb } from '../db';

export async function getSetting(key: string, def = '') {
  const d = await getDb();
  const r = await d.getFirstAsync<{ value: string }>('SELECT value FROM setting WHERE key=?', [key]);
  return r?.value ?? def;
}

export async function setSetting(key: string, value: string) {
  const d = await getDb();
  await d.runAsync(
    'INSERT INTO setting (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
    [key, value]
  );
}
