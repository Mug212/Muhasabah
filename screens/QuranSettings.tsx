import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch, StyleSheet } from 'react-native';
import { getSetting, setSetting } from '../lib/settings';
import { syncQuranReminder } from '../lib/quran';
import { fmtMins } from '../lib/checkin';
import { C } from '../lib/theme';

const PRESETS = [420, 780, 1080, 1200, 1320];

export default function QuranSettings() {
  const [on, setOn] = useState(true);
  const [mins, setMins] = useState(1200);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      setOn((await getSetting('qr_on', '1')) === '1');
      setMins(parseInt(await getSetting('qr_time', '1200'), 10));
    })();
  }, []);

  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3500); };
  const apply = async (nextOn: boolean, nextMins: number) => {
    setOn(nextOn); setMins(nextMins);
    await setSetting('qr_on', nextOn ? '1' : '0');
    await setSetting('qr_time', String(nextMins));
    let ok = false;
    try { ok = await syncQuranReminder(); }
    catch { return say('Reminders only work in the installed app, not in Expo Go.'); }
    if (!ok) say('Allow notifications for Muhasabah in your phone settings.');
    else if (nextOn) say(`Reminder set for ${fmtMins(nextMins)} each day.`);
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>Qur'an reminder</Text>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.item}>Daily reminder</Text>
          <Text style={s.hint}>With a Read button that saves the deed. Skipped once you have read.</Text>
        </View>
        <Switch value={on} onValueChange={v => apply(v, mins)}
          trackColor={{ true: C.sage, false: C.line }} thumbColor={on ? C.night : '#fff'} />
      </View>
      {on && (
        <>
          <View style={s.row}>
            <Text style={[s.item, { flex: 1 }]}>Time</Text>
            <Pressable onPress={() => apply(on, (mins - 15 + 1440) % 1440)} style={s.step}><Text style={s.stepT}>−</Text></Pressable>
            <Text style={s.time}>{fmtMins(mins)}</Text>
            <Pressable onPress={() => apply(on, (mins + 15) % 1440)} style={s.step}><Text style={s.stepT}>+</Text></Pressable>
          </View>
          <View style={s.chips}>
            {PRESETS.map(m => (
              <Pressable key={m} onPress={() => apply(on, m)} style={[s.chip, mins === m && s.chipOn]}>
                <Text style={[s.chipT, mins === m && { color: '#fff' }]}>{fmtMins(m)}</Text>
              </Pressable>
            ))}
          </View>
        </>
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  chipOn: { backgroundColor: C.night, borderColor: C.night },
  chipT: { fontSize: 12, color: C.ink },
  msg: { fontSize: 12, color: C.mute, textAlign: 'center' },
});
