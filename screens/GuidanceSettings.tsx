import React, { useEffect, useState } from 'react';
import { View, Text, Switch, StyleSheet } from 'react-native';
import { getSetting, setSetting } from '../lib/settings';
import { C } from '../lib/theme';

export default function GuidanceSettings() {
  const [on, setOn] = useState(true);
  useEffect(() => { getSetting('guide_on', '1').then(v => setOn(v === '1')); }, []);
  return (
    <View style={s.card}>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>Ayah and hadith popup</Text>
        <Text style={s.hint}>Shows a related ayah and hadith after you log a prayer, a good deed or a slip-up.</Text>
      </View>
      <Switch value={on} onValueChange={v => { setOn(v); setSetting('guide_on', v ? '1' : '0'); }}
        trackColor={{ true: C.sage, false: C.line }} thumbColor={on ? C.night : '#fff'} />
    </View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 15, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, color: C.mute, marginTop: 2 },
});
