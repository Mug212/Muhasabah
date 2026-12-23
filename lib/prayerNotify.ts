import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { compute, KEYS, NAMES, fmtTime, loadCfg, Cfg, Coords } from './prayerTimes';
import { getSetting } from './settings';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('prayer', {
      name: 'Prayer times',
      importance: Notifications.AndroidImportance.MAX,
    });
  } catch {}
}

export async function askNotifPermission() {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function doSchedule(coords: Coords, cfg: Cfg) {
  if (!(await askNotifPermission())) return;
  await ensureChannel();
  // cancel old prayer alerts only, and keep the evening check-in reminder
  const all = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of all) {
    if (n.content.data?.kind !== 'checkin') await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }

  const on: Record<string, boolean> = {};
  for (const k of KEYS) on[k] = (await getSetting(`pt_alert_${k}`, '1')) === '1';
  const before = (await getSetting('pt_before', '0')) === '1';
  const now = Date.now();

  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const t = compute(coords, d, cfg);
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
          content: { title: `Time for ${n.en}`, body: `${n.ar}  ·  ${fmtTime(when)}`, sound: 'default', data: { kind: 'prayer', prayer: k } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'prayer' },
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