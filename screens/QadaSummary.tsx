import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getOwed, madeUpBetween } from '../lib/qada';
import { usePrivacy } from '../lib/privacy';
import { C } from '../lib/theme';

export default function QadaSummary({ start, end }: { start: string; end: string }) {
  const { discreet } = usePrivacy();
  const [made, setMade] = useState(0);
  const [owed, setOwed] = useState(0);

  useEffect(() => {
    (async () => {
      setMade(await madeUpBetween(start, end));
      setOwed(Object.values(await getOwed()).reduce((a, b) => a + b, 0));
    })();
  }, [start, end]);

  if (!made && !owed) return null;
  const v = (n: number) => (discreet ? '•' : n);
  return (
    <View style={s.card}>
      <Text style={s.title}>Qada prayers</Text>
      <View style={s.row}>
        <View style={s.tile}><Text style={s.n}>{v(made)}</Text><Text style={s.l}>made up this period</Text></View>
        <View style={s.tile}><Text style={s.n}>{v(owed)}</Text><Text style={s.l}>still to make up</Text></View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: '#FBF7EA', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.line },
  n: { fontSize: 24, fontWeight: '700', color: C.night },
  l: { fontSize: 11, color: C.mute, marginTop: 2 },
});
