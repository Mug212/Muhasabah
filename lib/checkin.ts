import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getDb } from '../db';
import { getSetting } from './settings';
import { askNotifPermission } from './prayerNotify';

export const RATINGS = ['Heavy', 'Low', 'Okay', 'Good', 'Blessed'];

export type CheckIn = {
  date: string; rating: number | null; well: string; improve: string; intention: string;
};

export async function getCheckIn(date: string) {
  const d = await getDb();
  return d.getFirstAsync<CheckIn>('SELECT date,rating,well,improve,intention FROM checkin WHERE date=?', [date]);
}

export async function saveCheckIn(c: CheckIn) {
  const d = await getDb();
  await d.runAsync(
    `INSERT INTO checkin (date,rating,well,improve,intention,updated_at) VALUES (?,?,?,?,?,?)
     ON CONFLICT(date) DO UPDATE SET rating=excluded.rating, well=excluded.well,
       improve=excluded.improve, intention=excluded.intention, updated_at=excluded.updated_at`,
    [c.date, c.rating, c.well, c.improve, c.intention, Date.now()]);
}

// quick numbers for "your day at a glance"
export async function glance(date: string) {
  const d = await getDb();
  const one = async (sql: string, args: any[] = []) => (await d.getFirstAsync<{ c: number }>(sql, args))?.c ?? 0;
  return {
    prayers: await one(`SELECT COUNT(*) c FROM prayer_log WHERE date=? AND status IN ('on_time','late','jamaah')
                        AND prayer IN ('fajr','dhuhr','asr','maghrib','isha')`, [date]),
    zikrTotal: await one('SELECT COUNT(*) c FROM zikr_item WHERE archived=0'),
    zikrDone: await one(`SELECT COUNT(*) c FROM zikr_item i JOIN zikr_log l ON l.item_id=i.id AND l.date=?
                         WHERE i.archived=0 AND l.count>=i.target`, [date]),
    sawaab: await one('SELECT COUNT(*) c FROM sawaab_log WHERE date=?', [date]),
    gunah: await one('SELECT COUNT(*) c FROM gunah_log WHERE date=?', [date]),
  };
}

export function fmtMins(m: number) {
  const h = Math.floor(m / 60) % 24, mm = m % 60;
  return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

// Schedules (or cancels) the daily reminder based on saved settings
export async function syncCheckInReminder(): Promise<boolean> {
  const id = 'muhasabah-checkin';
  const on = (await getSetting('ci_on', '1')) === '1';
  if (!on) { await Notifications.cancelScheduledNotificationAsync(id).catch(() => {}); return true; }
  if (!(await askNotifPermission())) return false;
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('checkin', {
        name: 'Evening check-in',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    } catch {}
  }
  const mins = parseInt(await getSetting('ci_time', '1290'), 10); // default 9:30 PM
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: {
      title: 'Evening muhasabah',
      body: 'Take a quiet minute to look back on your day.',
      data: { kind: 'checkin' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: Math.floor(mins / 60), minute: mins % 60, channelId: 'checkin',
    },
  });
  return true;
}
