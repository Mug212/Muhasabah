import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { getSetting, setSetting } from '../lib/settings';
import { syncCheckInReminder, fmtMins } from '../lib/checkin';
import { C } from '../lib/theme';

export default function CheckInSettings() {
  const [on, setOn] = useState(true);
  const [mins, setMins] = useState(1290);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      setOn((await getSetting('ci_on', '1')) === '1');
      setMins(parseInt(await getSetting('ci_time', '1290'), 10));
    })();
  }, []);

  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  const apply = async (nextOn: boolean, nextMins: number) => {
    setOn(nextOn); setMins(nextMins);
    await setSetting('ci_on', nextOn ? '1' : '0');
    await setSetting('ci_time', String(nextMins));
    let ok = false;
    try { ok = await syncCheckInReminder(); }
    catch { return say('Reminders only work in the installed app, not in Expo Go.'); }
    if (!ok) say('Allow notifications for Muhasabah in your phone settings.');
    else if (nextOn) say(`Reminder set for ${fmtMins(nextMins)} every night.`);
  };
  const step = (d: number) => apply(on, (mins + d + 1440) % 1440);

  return (
    <View style={s.card}>
      <Text style={s.title}>Evening check-in</Text>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.item}>Nightly reminder</Text>
          <Text style={s.hint}>A gentle nudge to reflect on your day</Text>
        </View>
        <Switch value={on} onValueChange={v => apply(v, mins)}
          trackColor={{ true: C.sage, false: C.line }} thumbColor={on ? C.night : '#fff'} />
      </View>
      {on && (
        <View style={s.row}>
          <Text style={[s.item, { flex: 1 }]}>Time</Text>
          <Pressable onPress={() => step(-15)} style={s.step}><Text style={s.stepT}>−</Text></Pressable>
          <Text style={s.time}>{fmtMins(mins)}</Text>
          <Pressable onPress={() => step(15)} style={s.step}><Text style={s.stepT}>+</Text></Pressable>
        </View>
      )}
      {!!msg && <Text style={s.msg}>{msg}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { fontSize: 14, color: C.ink, fontWeight: '600' },
  hint: { fontSize: 12, color: C.mute },
  step: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  stepT: { fontSize: 20, color: C.night, marginTop: -2 },
  time: { fontSize: 15, fontWeight: '700', color: C.night, minWidth: 82, textAlign: 'center' },
  msg: { fontSize: 12, color: C.mute, textAlign: 'center' },
});
