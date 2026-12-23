import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { compute, KEYS, NAMES, fmtTime, loadCfg, Cfg, Coords } from './prayerTimes';
import { getSetting } from './settings';
import { getDb } from '../db';
import { dateKey } from './dates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  const defs: [string, string, number][] = [
    ['prayer', 'Prayer times', Notifications.AndroidImportance.MAX],
    ['ask', 'Did you pray?', Notifications.AndroidImportance.HIGH],
    ['quran', "Qur'an reminder", Notifications.AndroidImportance.HIGH],
  ];
  for (const [id, name, importance] of defs) {
    try { await Notifications.setNotificationChannelAsync(id, { name, importance }); } catch {}
  }
}
const ensureChannel = ensureChannels;

export async function askNotifPermission() {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function doSchedule(coords: Coords, cfg: Cfg) {
  if (!(await askNotifPermission())) return;
  await ensureChannel();
  // cancel old prayer alerts only. Keep the check-in, Qur'an and snooze reminders.
  const keep = ['checkin', 'quran', 'snooze', 'quran-snooze', 'ask-test'];
  const all = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of all) {
    if (!keep.includes(String(n.content.data?.kind))) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }

  const on: Record<string, boolean> = {};
  for (const k of KEYS) on[k] = (await getSetting(`pt_alert_${k}`, '1')) === '1';
  const before = (await getSetting('pt_before', '0')) === '1';
  const ask = (await getSetting('pt_ask', '1')) === '1';
  const askMin = parseInt(await getSetting('pt_ask_min', '30'), 10) || 30;
  const now = Date.now();

  // prayers already logged today don't need a "Did you pray?" question
  const db = await getDb();
  const doneToday = new Set(
    (await db.getAllAsync<{ prayer: string }>('SELECT prayer FROM prayer_log WHERE date=?', [dateKey()])).map(r => r.prayer));

  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const t = compute(coords, d, cfg);
    const dk = dateKey(d);
    for (const k of KEYS) {
      if (!on[k]) continue;
      const when = t[k];
      const n = NAMES[k];
      if (before) {
        const b = new Date(when.getTime() - 10 * 60000);
        if (b.getTime() > now) {
          await Notifications.scheduleNotificationAsync({
            content: { title: `${n.en} in 10 minutes`, body: `${n.ar}  ·  ${fmtTime(when)}`, sound: 'default', data: { kind: 'prayer' } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: b, channelId: 'prayer' },
          });
        }
      }
      if (when.getTime() > now) {
        await Notifications.scheduleNotificationAsync({
          content: { title: `Time for ${n.en}`, body: `${n.ar}  ·  ${fmtTime(when)}`, sound: 'default', data: { kind: 'prayer', prayer: k, date: dk } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'prayer' },
        });
      }
      // follow-up question with Yes / No / Remind buttons, a bit after the prayer time
      const askAt = new Date(when.getTime() + askMin * 60000);
      if (ask && askAt.getTime() > now && !(i === 0 && doneToday.has(k))) {
        await Notifications.scheduleNotificationAsync({
          identifier: `ask-${dk}-${k}`,
          content: {
            title: `Did you pray ${n.en}?`,
            body: `${n.ar}  ·  Tap a button below`,
            sound: 'default',
            categoryIdentifier: 'prayer',
            data: { kind: 'ask', prayer: k, date: dk },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: askAt, channelId: 'ask' },
        });
      }
    }
  }
}

// runs one schedule at a time so two quick calls can't create duplicates
let chain: Promise<void> = Promise.resolve();
export function schedulePrayerAlerts(coords: Coords, cfg: Cfg) {
  chain = chain.then(() => doSchedule(coords, cfg)).catch(() => {});
  return chain;
}

export async function testAlert() {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Test alert', body: 'Prayer alerts are working. بارك الله فيك', sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: 'prayer' },
  });
}
