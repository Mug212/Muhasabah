import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch, StyleSheet, Linking } from 'react-native';
import { getSetting, setSetting } from '../lib/settings';
import { usePrayerTimes } from '../lib/usePrayerTimes';
import { usePrayerStore } from '../lib/prayerStore';
import { KEYS, NAMES, METHODS, fmtTime } from '../lib/prayerTimes';
import { testAlert, askNotifPermission } from '../lib/prayerNotify';
import { testAskNotification, setupNotificationActions } from '../lib/notifActions';
import { bgStatus } from '../lib/notifTask';
import { tr } from '../lib/i18n';
import { C } from '../lib/theme';

export default function PrayerSettings() {
  const pt = usePrayerTimes();
  const [alerts, setAlerts] = useState<Record<string, boolean>>({});
  const [before, setBefore] = useState(false);
  const [ask, setAsk] = useState(true);
  const [askMin, setAskMin] = useState(30);
  const [openApp, setOpenApp] = useState(true);
  const [bg, setBg] = useState<{ ready: boolean; last: number | null; err: string } | null>(null);
  const refreshBg = () => bgStatus().then(setBg).catch(() => {});
  const [msg, setMsg] = useState('');
  const [locMsg, setLocMsg] = useState('');

  useEffect(() => {
    (async () => {
      const a: Record<string, boolean> = {};
      for (const k of KEYS) a[k] = (await getSetting(`pt_alert_${k}`, '1')) === '1';
      setAlerts(a);
      setBefore((await getSetting('pt_before', '0')) === '1');
      setAsk((await getSetting('pt_ask', '1')) === '1');
      setAskMin(parseInt(await getSetting('pt_ask_min', '30'), 10) || 30);
      setOpenApp((await getSetting('notif_open', '1')) === '1');
      refreshBg();
    })();
  }, []);

  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  const refresh = async () => {
    setLocMsg('');
    const r = await pt.locate(true);
    const t =
      r === 'ok' ? `Location updated: ${usePrayerStore.getState().place}`
      : r === 'denied' ? 'Location permission is needed. Tap Refresh and choose Allow.'
      : r === 'blocked' ? 'Location is blocked for this app. Opening settings so you can allow it.'
      : r === 'gps_off' ? "Turn on your phone's location (GPS), then tap Refresh again."
      : "Couldn't get your location. Try again with GPS on, or near a window.";
    setLocMsg(t);
    setTimeout(() => setLocMsg(''), 6000);
    if (r === 'blocked') Linking.openSettings();
  };
  const setMethod = async (m: string) => { await setSetting('pt_method', m); pt.reload(); };
  const setMadhab = async (m: string) => { await setSetting('pt_madhab', m); pt.reload(); };
  const toggle = async (k: string, v: boolean) => {
    setAlerts(a => ({ ...a, [k]: v }));
    await setSetting(`pt_alert_${k}`, v ? '1' : '0');
    pt.reschedule();
  };
  const toggleBefore = async (v: boolean) => {
    setBefore(v);
    await setSetting('pt_before', v ? '1' : '0');
    pt.reschedule();
  };
  const toggleOpen = async (v: boolean) => {
    setOpenApp(v);
    await setSetting('notif_open', v ? '1' : '0');
    await setupNotificationActions();
    say(v ? 'Buttons will open the app and save your answer.' : 'Buttons will work quietly. Use the test to check.');
  };
  const toggleAsk = async (v: boolean) => {
    setAsk(v);
    await setSetting('pt_ask', v ? '1' : '0');
    pt.reschedule();
  };
  const pickMin = async (m: number) => {
    setAskMin(m);
    await setSetting('pt_ask_min', String(m));
    pt.reschedule();
  };
  const testAsk = async () => {
    if (!(await askNotifPermission())) return say('Allow notifications for Muhasabah in your phone settings.');
    try {
      await testAskNotification();
      say('Test question in 10 seconds. Pull the notification down and tap a button.');
    } catch {
      say('Notification buttons only work in the installed app, not in Expo Go.');
    }
  };
  const test = async () => {
    if (!(await askNotifPermission())) return say('Allow notifications for Muhasabah in your phone settings.');
    try {
      await testAlert();
      say('Test alert in 5 seconds. You can lock the screen.');
    } catch {
      say('Alerts only work in the installed app, not in Expo Go.');
    }
  };

  const track = { true: C.sage, false: C.line };
  return (
    <View style={s.card}>
      <Text style={s.title}>Prayer times</Text>

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.item}>{pt.place || (pt.status === 'ok' ? 'Location saved' : 'Location not set')}</Text>
          <Text style={s.hint}>Updates automatically when you open the app</Text>
        </View>
        <Pressable onPress={refresh} disabled={pt.busy} style={[s.small, pt.busy && { opacity: 0.6 }]}>
          <Text style={s.smallT}>{pt.busy ? 'Updating…' : 'Refresh'}</Text>
        </Pressable>
      </View>
      {!!locMsg && <Text style={s.msg}>{locMsg}</Text>}

      <Text style={s.label}>Calculation method</Text>
      <View style={s.chips}>
        {METHODS.map(m => (
          <Pressable key={m.key} onPress={() => setMethod(m.key)} style={[s.chip, pt.cfg.method === m.key && s.chipOn]}>
            <Text style={[s.chipT, pt.cfg.method === m.key && { color: '#fff' }]}>{m.label}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>Asr time</Text>
      <View style={s.chips}>
        {([['standard', 'Standard (Shafi, Maliki, Hanbali)'], ['hanafi', 'Hanafi']] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => setMadhab(k)} style={[s.chip, pt.cfg.madhab === k && s.chipOn]}>
            <Text style={[s.chipT, pt.cfg.madhab === k && { color: '#fff' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {pt.today && (
        <View style={s.times}>
          {KEYS.map(k => (
            <View key={k} style={s.tRow}><Text style={s.item}>{NAMES[k].en}</Text><Text style={s.itemN}>{fmtTime(pt.today![k])}</Text></View>
          ))}
          <Text style={s.hint}>Compare with your local masjid timetable. If they differ, try another method.</Text>
        </View>
      )}

      <Text style={s.label}>Alerts</Text>
      {KEYS.map(k => (
        <View key={k} style={s.row}>
          <Text style={[s.item, { flex: 1 }]}>{NAMES[k].en}  <Text style={{ color: C.gold }}>{NAMES[k].ar}</Text></Text>
          <Switch value={!!alerts[k]} onValueChange={v => toggle(k, v)} trackColor={track} thumbColor={alerts[k] ? C.night : '#fff'} />
        </View>
      ))}
      <View style={s.row}>
        <Text style={[s.item, { flex: 1 }]}>Also remind 10 minutes before</Text>
        <Switch value={before} onValueChange={toggleBefore} trackColor={track} thumbColor={before ? C.night : '#fff'} />
      </View>

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.item}>Ask "Did you pray?"</Text>
          <Text style={{ fontSize: 12, color: C.mute }}>A notification with Yes, No and Remind in 15 min buttons.</Text>
        </View>
        <Switch value={ask} onValueChange={toggleAsk} trackColor={track} thumbColor={ask ? C.night : '#fff'} />
      </View>
      {ask && (
        <View style={s.chips}>
          {[15, 30, 45, 60].map(m => (
            <Pressable key={m} onPress={() => pickMin(m)} style={[s.chip, askMin === m && s.chipOn]}>
              <Text style={[s.chipT, askMin === m && { color: '#fff' }]}>{m} min after</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.item}>{tr("Open the app when I tap a button")}</Text>
          <Text style={{ fontSize: 12, color: C.mute }}>
            On: always works, the app opens for a moment. Off: works without opening, if your phone allows it.
          </Text>
        </View>
        <Switch value={openApp} onValueChange={toggleOpen} trackColor={track} thumbColor={openApp ? C.night : '#fff'} />
      </View>
      {!openApp && bg && (
        <Text style={{ fontSize: 12, color: bg.ready ? C.night : '#8A5A00' }} onPress={refreshBg}>
          {bg.ready ? 'Quiet buttons are set up.' : 'Quiet buttons are not set up in this build. Keep the switch above on.'}
          {bg.last ? `  Last quiet tap: ${new Date(bg.last).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.` : '  No quiet tap yet.'}
          {bg.err ? `  Error: ${bg.err}` : ''}
        </Text>
      )}

      <Pressable onPress={testAsk} style={s.btn}><Text style={s.btnT}>Test the Yes / No buttons</Text></Pressable>
      <Pressable onPress={test} style={s.btn}><Text style={s.btnT}>Send a test alert</Text></Pressable>
      {!!msg && <Text style={s.msg}>{msg}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { fontSize: 14, color: C.ink, fontWeight: '600' },
  itemN: { fontSize: 14, color: C.night, fontWeight: '700' },
  hint: { fontSize: 12, color: C.mute },
  label: { fontSize: 12, color: C.mute, fontWeight: '700', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  chipOn: { backgroundColor: C.night, borderColor: C.night },
  chipT: { fontSize: 12, color: C.ink },
  small: { backgroundColor: C.goldSoft, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14 },
  smallT: { color: C.night, fontWeight: '700', fontSize: 13 },
  times: { backgroundColor: '#FBF7EA', borderRadius: 14, padding: 12, gap: 6, borderWidth: 1, borderColor: C.line },
  tRow: { flexDirection: 'row', justifyContent: 'space-between' },
  btn: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  btnT: { color: C.gold, fontWeight: '700', fontSize: 14 },
  msg: { fontSize: 12, color: C.mute, textAlign: 'center' },
});
