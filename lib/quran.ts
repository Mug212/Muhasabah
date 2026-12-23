import * as Notifications from 'expo-notifications';
import { getDb } from '../db';
import { getSetting } from './settings';
import { dateKey } from './dates';
import { askNotifPermission, ensureChannels } from './prayerNotify';

const TITLE = "Read Qur'an";

async function catId(): Promise<number | null> {
  const d = await getDb();
  const q = () => d.getFirstAsync<{ id: number }>("SELECT id FROM category WHERE type='sawaab' AND name='Quran reading'");
  const r = await q();
  if (r) return r.id;
  await d.runAsync("INSERT OR IGNORE INTO category (type,name) VALUES ('sawaab','Quran reading')");
  return (await q())?.id ?? null;
}

export async function quranState(date: string) {
  const d = await getDb();
  const id = await catId();
  if (id === null) return { read: false, undoable: false };
  const all = await d.getFirstAsync<{ c: number }>('SELECT COUNT(*) c FROM sawaab_log WHERE date=? AND category_id=?', [date, id]);
  const mine = await d.getFirstAsync<{ c: number }>('SELECT COUNT(*) c FROM sawaab_log WHERE date=? AND category_id=? AND title=?', [date, id, TITLE]);
  return { read: (all?.c ?? 0) > 0, undoable: (mine?.c ?? 0) > 0 };
}

export async function cancelQuranToday() {
  for (const id of [`quran-${dateKey()}`, 'quran-snooze']) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  for (const n of shown) {
    const k = (n.request.content.data as any)?.kind;
    if (k === 'quran' || k === 'quran-snooze') await Notifications.dismissNotificationAsync(n.request.identifier).catch(() => {});
  }
}

// Saves today's Qur'an reading as a good deed. Only once a day, however many times it is tapped.
export async function markQuranRead(date: string) {
  if ((await quranState(date)).read) return false;
  const d = await getDb();
  await d.runAsync(
    'INSERT INTO sawaab_log (date,category_id,title,note,logged_at) VALUES (?,?,?,?,?)',
    [date, await catId(), TITLE, null, Date.now()]);
  await cancelQuranToday();
  return true;
}

export async function undoQuranRead(date: string) {
  const d = await getDb();
  const id = await catId();
  await d.runAsync('DELETE FROM sawaab_log WHERE date=? AND category_id=? AND title=?', [date, id, TITLE]);
}

// Schedules the next 7 evenings. Skips today if you already read, so it never nags after the fact.
export async function syncQuranReminder(): Promise<boolean> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of all) {
    const k = (n.content.data as any)?.kind;
    if (k === 'quran') await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
  }
  if ((await getSetting('qr_on', '1')) !== '1') return true;
  if (!(await askNotifPermission())) return false;
  await ensureChannels();

  const mins = parseInt(await getSetting('qr_time', '1200'), 10); // default 8:00 PM
  const readToday = (await quranState(dateKey())).read;
  const now = Date.now();
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    if (d.getTime() <= now || (i === 0 && readToday)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `quran-${dateKey(d)}`,
      content: {
        title: "Qur'an reading",
        body: "Did you read the Qur'an today?",
        sound: 'default',
        categoryIdentifier: 'quran',
        data: { kind: 'quran' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d, channelId: 'quran' },
    });
  }
  return true;
}
