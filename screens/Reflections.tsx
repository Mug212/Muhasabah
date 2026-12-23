import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getDb } from '../db';
import { usePrivacy } from '../lib/privacy';
import { RATINGS } from '../lib/checkin';
import { parseKey } from '../lib/dates';
import { C } from '../lib/theme';

type Row = { date: string; rating: number | null; well: string; improve: string; intention: string };

export default function Reflections({ start, end }: { start: string; end: string }) {
  const { discreet } = usePrivacy();
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    (async () => {
      const db = await getDb();
      setRows(await db.getAllAsync<Row>(
        'SELECT date,rating,well,improve,intention FROM checkin WHERE date BETWEEN ? AND ? ORDER BY date DESC',
        [start, end]));
    })();
  }, [start, end]);

  if (!rows.length) return null;
  const shown = rows.slice(0, 7);

  return (
    <View style={s.card}>
      <Text style={s.title}>Reflections  <Text style={s.count}>{rows.length}</Text></Text>
      {discreet ? (
        <Text style={s.hint}>Hidden in discreet mode.</Text>
      ) : (
        shown.map(r => (
          <View key={r.date} style={s.item}>
            <Text style={s.date}>
              {parseKey(r.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
              {r.rating !== null ? `  ·  ${RATINGS[r.rating]}` : ''}
            </Text>
            {!!r.well && <Text style={s.line}><Text style={s.k}>Shukr: </Text>{r.well}</Text>}
            {!!r.improve && <Text style={s.line}><Text style={s.k}>To improve: </Text>{r.improve}</Text>}
            {!!r.intention && <Text style={s.line}><Text style={s.k}>Intention: </Text>{r.intention}</Text>}
          </View>
        ))
      )}
      {!discreet && rows.length > shown.length && <Text style={s.hint}>+ {rows.length - shown.length} earlier</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  count: { color: C.mute, fontWeight: '400', fontSize: 13 },
  item: { gap: 3, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 },
  date: { fontSize: 12, fontWeight: '700', color: C.night },
  line: { fontSize: 13, color: C.ink, lineHeight: 18 },
  k: { color: C.mute },
  hint: { fontSize: 12, color: C.mute },
});
