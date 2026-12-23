import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, StatusBar, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import Dashboard from './screens/Dashboard';
import ZikrManager from './screens/ZikrManager';
import Reports from './screens/Reports';
import Qada from './screens/Qada';
import Settings from './screens/Settings';
import LockScreen from './screens/LockScreen';
import CheckIn from './screens/CheckIn';
import { usePrivacy, hasPin } from './lib/privacy';
import { useUI } from './lib/ui';
import { getSetting } from './lib/settings';
import { syncCheckInReminder } from './lib/checkin';
import { C } from './lib/theme';

const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'zikr', label: 'Zikr', icon: 'sparkles' },
  { key: 'qada', label: 'Qada', icon: 'time' },
  { key: 'reports', label: 'Reports', icon: 'stats-chart' },
  { key: 'settings', label: 'Settings', icon: 'settings' },
] as const;

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('home');
  const [ready, setReady] = useState(false);
  const { locked, unlock, lock, setDiscreet } = usePrivacy();
  const openCheckIn = useUI(s => s.openCheckIn);

  useEffect(() => {
    (async () => {
      setDiscreet((await getSetting('discreet', '0')) === '1');
      if (!(await hasPin())) unlock();
      setReady(true);
    })();
  }, []);

  // keep the nightly reminder scheduled
  useEffect(() => { if (ready && !locked) syncCheckInReminder().catch(() => {}); }, [ready, locked]);

  // tapping the check-in notification opens the reflection sheet
  useEffect(() => {
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (r?.notification.request.content.data?.kind === 'checkin') { setTab('home'); openCheckIn(); }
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
      <View style={{ flex: 1 }}>
        {tab === 'home' && <Dashboard />}
        {tab === 'zikr' && <ZikrManager />}
        {tab === 'qada' && <Qada />}
        {tab === 'reports' && <Reports />}
        {tab === 'settings' && <Settings />}
      </View>
      <View style={s.bar}>
        {TABS.map(t => {
          const on = tab === t.key;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={s.tab}>
              <Ionicons name={(on ? t.icon : `${t.icon}-outline`) as any} size={22} color={on ? C.gold : '#9FB5B1'} />
              <Text style={[s.tabT, on && { color: C.gold }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <CheckIn />
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.night, paddingTop: 10, paddingBottom: 16, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabT: { fontSize: 11, color: '#9FB5B1' },
});