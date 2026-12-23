import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useUI } from '../lib/ui';
import { usePrivacy } from '../lib/privacy';
import { getCheckIn, CheckIn } from '../lib/checkin';
import { dateKey } from '../lib/dates';
import { C } from '../lib/theme';

export default function CheckInCard() {
  const { openCheckIn, version } = useUI();
  const { discreet } = usePrivacy();
  const [ci, setCi] = useState<CheckIn | null>(null);

  useEffect(() => { getCheckIn(dateKey()).then(r => setCi(r ?? null)); }, [version]);

  return (
    <View style={s.card}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.title}>Evening muhasabah  <Text style={s.ar}>المحاسبة</Text></Text>
        <Text style={s.sub} numberOfLines={2}>
          {!ci
            ? 'A quiet minute to look back on today'
            : ci.intention
              ? `Tomorrow: ${discreet ? '•••' : ci.intention}`
              : 'Reflected today. May it be accepted.'}
        </Text>
      </View>
      <Pressable onPress={openCheckIn} style={[s.btn, ci && { backgroundColor: C.goldSoft }]}>
        <Text style={[s.btnT, ci && { color: C.night }]}>{ci ? 'Edit' : 'Reflect'}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 15, fontWeight: '700', color: C.ink },
  ar: { fontSize: 17, color: C.gold, fontWeight: '400' },
  sub: { fontSize: 12, color: C.mute },
  btn: { backgroundColor: C.night, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 16 },
  btnT: { color: C.gold, fontWeight: '700', fontSize: 13 },
});
