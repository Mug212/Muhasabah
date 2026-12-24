import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, StatusBar, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Dashboard from './screens/Dashboard';
import ZikrManager from './screens/ZikrManager';
import Reports from './screens/Reports';
import Qada from './screens/Qada';
import Settings from './screens/Settings';
import LockScreen from './screens/LockScreen';
import CheckIn from './screens/CheckIn';
import UpdateBanner from './screens/UpdateBanner';
import { usePrivacy, hasPin } from './lib/privacy';
import { useUI } from './lib/ui';
import { getSetting } from './lib/settings';
import { syncCheckInReminder } from './lib/checkin';
import { syncQuranReminder } from './lib/quran';
import { setupNotificationActions, handleNotificationResponse } from './lib/notifActions';
import { usePrayerBootstrap } from './lib/usePrayerTimes';
import { C } from './lib/theme';
import { tr, useLang, loadLang } from './lib/i18n';
import * as Updates from 'expo-updates';
import { useUpdateStore } from './lib/appUpdate';

const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'zikr', label: 'Zikr', icon: 'sparkles' },
  { key: 'qada', label: 'Qada', icon: 'time' },
  { key: 'reports', label: 'Reports', icon: 'stats-chart' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
] as const;

function Main() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('home');
  const [ready, setReady] = useState(false);
  const { locked, unlock, lock, setDiscreet } = usePrivacy();
  const openCheckIn = useUI(s => s.openCheckIn);
  const lang = useLang(s => s.lang);
  const { isUpdatePending } = Updates.useUpdates();
  const newBuild = useUpdateStore(s => s.build);
  const dot = !!newBuild || isUpdatePending;
  useEffect(() => { loadLang(); }, []);
  usePrayerBootstrap(ready && !locked);

  useEffect(() => {
    (async () => {
      try { setDiscreet((await getSetting('discreet', '0')) === '1'); } catch {}
      let pin = false;
      try { pin = await hasPin(); } catch {}
      if (!pin) unlock();
      setReady(true);
    })();
  }, []);

  // keep the nightly reminder scheduled
  useEffect(() => {
    if (ready && !locked) {
      syncCheckInReminder().catch(() => {});
      syncQuranReminder().catch(() => {});
    }
  }, [ready, locked]);

  // registers the Yes / No / Remind and Read buttons on notifications
  useEffect(() => { setupNotificationActions(); }, []);

  // tapping the check-in notification opens the reflection sheet
  useEffect(() => {
    // button taps (Yes / No / Remind / Read) are handled here without opening the app
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      handleNotificationResponse(r).then(res => {
        if (res === 'checkin') { setTab('home'); openCheckIn(); }
      }).catch(() => {});
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  // lock again after 30s in the background
  useEffect(() => {
    let left = 0;
    const sub = AppState.addEventListener('change', async st => {
      if (st === 'background') left = Date.now();
      else if (st === 'active' && left) {
        if (Date.now() - left > 30000 && (await hasPin())) lock();
        left = 0;
      }
    });
    return () => sub.remove();
  }, []);

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.night }} />;
  if (locked) return <LockScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <StatusBar barStyle="light-content" backgroundColor={C.night} />
      <View style={{ flex: 1 }} key={lang}>
        {tab === 'home' && <Dashboard />}
        {tab === 'zikr' && <ZikrManager />}
        {tab === 'qada' && <Qada />}
        {tab === 'reports' && <Reports />}
        {tab === 'settings' && <Settings />}
      </View>
      <UpdateBanner />
      <View style={[s.bar, { paddingBottom: insets.bottom + 10 }]}>
        {TABS.map(t => {
          const on = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={s.tab}>
              <View>
                <Ionicons name={(on ? t.icon : `${t.icon}-outline`) as any} size={22} color={on ? C.gold : '#9FB5B1'} />
                {t.key === 'settings' && dot && <View style={s.dot} />}
              </View>
              <Text style={[s.tabT, on && { color: C.gold }]}>{tr(t.label)}</Text>
            </Pressable>
          );
        })}
      </View>
      <CheckIn />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.night, paddingTop: 10, paddingBottom: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  dot: { position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: '#E5484D', borderWidth: 1.5, borderColor: C.night },
  tabT: { fontSize: 11, color: '#9FB5B1' },
});
