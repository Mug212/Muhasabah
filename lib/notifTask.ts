import * as Notifications from 'expo-notifications';
import { handleNotificationResponse } from './notifActions';
import { getSetting, setSetting } from './settings';

// Lets the Yes / No / Remind buttons work when the app is closed (Android).
// Needs expo-task-manager in the build. If it is missing, this is skipped and nothing breaks.
export const BG_TASK = 'MUHASABAH-NOTIFICATION-ACTIONS';
let TM: any = null;
try {
  TM = require('expo-task-manager');
  TM.defineTask(BG_TASK, async ({ data }: any) => {
    try {
      await setSetting('bg_last', String(Date.now()));
      await setSetting('bg_err', '');
      if (data && typeof data === 'object' && 'actionIdentifier' in data) await handleNotificationResponse(data);
    } catch (e: any) {
      try { await setSetting('bg_err', String(e?.message ?? e).slice(0, 200)); } catch {}
    }
  });
  Notifications.registerTaskAsync(BG_TASK).catch(() => {});
} catch {}

// Used on the Settings screen so you can see whether closed-app buttons are set up
export async function bgStatus(): Promise<{ ready: boolean; last: number | null; err: string }> {
  let ready = false;
  try { ready = !!TM && (await TM.isAvailableAsync()) && (await TM.isTaskRegisteredAsync(BG_TASK)); } catch {}
  const last = parseInt(await getSetting('bg_last', '0'), 10) || null;
  return { ready, last, err: await getSetting('bg_err', '') };
}
