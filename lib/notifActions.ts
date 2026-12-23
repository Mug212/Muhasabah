import * as Notifications from 'expo-notifications';
import { getDb, setPrayer } from '../db';
import { getSetting, setSetting } from './settings';
import { compute, loadCfg, NAMES, Key } from './prayerTimes';
import { dateKey, parseKey } from './dates';
import { syncQadaOnStatus } from './qada';
import { markQuranRead } from './quran';
import { ensureChannels } from './prayerNotify';
import { useUI } from './ui';

const DATE = Notifications.SchedulableTriggerInputTypes.DATE;

// "Open the app when I tap a button" is on by default because it always works. Turning it off
// makes the buttons work quietly in the background, which needs a build with expo-task-manager.
export async function setupNotificationActions() {
  const open = (await getSetting('notif_open', '1')) === '1';
  const o = { opensAppToForeground: open };
  try {
    await Notifications.setNotificationCategoryAsync('prayer', [
      { identifier: 'yes', buttonTitle: 'Yes, I prayed', options: o },
      { identifier: 'no', buttonTitle: 'No', options: o },
      { identifier: 'snooze', buttonTitle: 'Remind in 15 min', options: { opensAppToForeground: false } },
    ]);
    await Notifications.setNotificationCategoryAsync('quran', [
      { identifier: 'read', buttonTitle: 'Read ✓', options: o },
      { identifier: 'snooze', buttonTitle: 'Remind in 15 min', options: { opensAppToForeground: false } },
    ]);
  } catch {}
}

// Tapping "Yes" inside the prayer window is On time. After the window it is saved as Late.
async function statusFor(prayer: Key, date: string): Promise<'on_time' | 'late'> {
  try {
    const lat = await getSetting('lat');
    const lng = await getSetting('lng');
    if (!lat || !lng) return 'on_time';
    const cfg = await loadCfg();
    const c = { lat: +lat, lng: +lng };
    const d = parseKey(date);
    const n = new Date(d); n.setDate(n.getDate() + 1);
    const t = compute(c, d, cfg);
    const t2 = compute(c, n, cfg);
    const end = { fajr: t.sunrise, dhuhr: t.asr, asr: t.maghrib, maghrib: t.isha, isha: t2.fajr }[prayer];
    return Date.now() < end.getTime() ? 'on_time' : 'late';
  } catch { return 'on_time'; }
}

// Removes the pending question (and a showing one) once you've logged that prayer in the app
export async function cancelPrayerPending(date: string, prayer: string) {
  for (const id of [`ask-${date}-${prayer}`, `snooze-${date}-${prayer}`]) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }
  const shown = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  for (const n of shown) {
    const d: any = n.request.content.data;
    if ((d?.kind === 'ask' || d?.kind === 'snooze') && d.prayer === prayer && d.date === date) {
      await Notifications.dismissNotificationAsync(n.request.identifier).catch(() => {});
    }
  }
}

async function snooze(data: any) {
  await ensureChannels();
  const when = new Date(Date.now() + 15 * 60000);
  if (data.kind === 'quran' || data.kind === 'quran-snooze') {
    await Notifications.scheduleNotificationAsync({
      identifier: 'quran-snooze',
      content: { title: "Qur'an reading", body: "Did you read the Qur'an today?", sound: 'default', categoryIdentifier: 'quran', data: { kind: 'quran-snooze' } },
      trigger: { type: DATE, date: when, channelId: 'quran' },
    });
    return;
  }
  const n = NAMES[data.prayer as Key];
  if (!n) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `snooze-${data.date}-${data.prayer}`,
    content: { title: `Did you pray ${n.en}?`, body: `${n.ar}  ·  Reminder`, sound: 'default', categoryIdentifier: 'prayer', data: { kind: 'snooze', prayer: data.prayer, date: data.date } },
    trigger: { type: DATE, date: when, channelId: 'ask' },
  });
}

export async function testAskNotification() {
  await ensureChannels();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Did you pray Dhuhr? (test)', body: 'Tap a button. Nothing will be logged.', sound: 'default', categoryIdentifier: 'prayer', data: { kind: 'ask-test', prayer: 'dhuhr', date: dateKey() } },
    trigger: { type: DATE, date: new Date(Date.now() + 10000), channelId: 'ask' },
  });
}

async function doHandle(r: Notifications.NotificationResponse): Promise<'checkin' | null> {
  const req: any = r?.notification?.request;
  if (!req) return null;
  let data: any = req.content?.data ?? {};
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = {}; } }
  const action = r.actionIdentifier;

  // the same tap can reach us twice (listener + background task), or be replayed at launch
  const when = r.notification?.date ? String(r.notification.date) : `m${Math.floor(Date.now() / 60000)}`;
  const sig = `${req.identifier ?? 'x'}|${action}|${when}`;
  if ((await getSetting('last_resp', '')) === sig) return null;
  await setSetting('last_resp', sig);
  try { (Notifications as any).clearLastNotificationResponse?.(); } catch {}

  if (action === Notifications.DEFAULT_ACTION_IDENTIFIER) return data.kind === 'checkin' ? 'checkin' : null;

  if (data.kind === 'ask-test') {
    const label = action === 'yes' ? 'Yes, I prayed' : action === 'no' ? 'No' : 'Remind in 15 min';
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Buttons work ✓', body: `You tapped "${label}". Nothing was logged.` },
      trigger: { channelId: 'ask' },
    });
    return null;
  }

  if (data.kind === 'quran' || data.kind === 'quran-snooze') {
    if (action === 'read') { await markQuranRead(dateKey()); useUI.getState().bump(); }
    else if (action === 'snooze') await snooze(data);
    return null;
  }

  if ((data.kind === 'ask' || data.kind === 'snooze') && data.prayer && data.date) {
    if (action === 'snooze') { await snooze(data); return null; }
    const p = data.prayer as Key;
    const date = data.date as string;
    const db = await getDb();
    const row = await db.getFirstAsync<{ status: string }>('SELECT status FROM prayer_log WHERE date=? AND prayer=?', [date, p]);
    const prev = row?.status;
    if (action === 'yes' && (!prev || prev === 'missed')) {
      const st = await statusFor(p, date);
      await setPrayer(p, st, date);
      await syncQadaOnStatus(prev, st, p);
    } else if (action === 'no' && !prev) {
      await setPrayer(p, 'missed', date);
      await syncQadaOnStatus(undefined, 'missed', p);
    }
    await cancelPrayerPending(date, p);
    useUI.getState().bump();
  }
  return null;
}

// one tap at a time, so a double delivery can't add to Qada twice
let chain: Promise<unknown> = Promise.resolve();
export function handleNotificationResponse(r: Notifications.NotificationResponse) {
  const run = chain.then(() => doHandle(r));
  chain = run.catch(() => {});
  return run;
}
