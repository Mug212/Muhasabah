import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { loadQuranRanges } from '../lib/reportData';
import { parseKey } from '../lib/dates';
import { C } from '../lib/theme';

const t = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// Qur'an reading for the report period, with the date and time of each reading
export default function QuranReport({ start, end }: { start: string; end: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadQuranRanges>> | null>(null);
  useEffect(() => { loadQuranRanges(start, end).then(setData); }, [start, end]);
  if (!data) return null;
  const list = data.ranges.slice().reverse().slice(0, 40);
  return (
    <View style={s.card}>
      <Text style={s.title}>Qur'an reading</Text>
      <Text style={s.hint}>{data.total} ayah{data.total === 1 ? '' : 's'} read in this period</Text>
      {list.length === 0 && <Text style={s.hint}>Nothing logged in the reader yet.</Text>}
      {list.map((r, i) => (
        <View key={i} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.item}>{r.surah}  ·  {r.from === r.to ? `ayah ${r.from}` : `ayahs ${r.from} to ${r.to}`}</Text>
            <Text style={s.hint}>
              {parseKey(r.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}  ·  {t(r.start)}
              {r.end - r.start > 60000 ? ` to ${t(r.end)}` : ''}
            </Text>
          </View>
          <Text style={s.n}>{r.count}</Text>
        </View>
      ))}
      {data.ranges.length > 40 && <Text style={s.hint}>Showing the latest 40. The PDF has the full list.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 },
  item: { fontSize: 14, color: C.ink, fontWeight: '600' },
  hint: { fontSize: 12, color: C.mute },
  n: { fontSize: 18, fontWeight: '700', color: C.night },
});
