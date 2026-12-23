import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Vibration, ScrollView } from 'react-native';
import { getDb, today } from '../db';
import { adhkarFor, Dhikr } from '../lib/adhkarData';
import { C } from '../lib/theme';
import { tr } from '../lib/i18n';

type Period = 'morning' | 'evening';

// Morning or evening adhkar as a dropdown. Every dhikr has its own counter with the sunnah count.
export default function AdhkarCard({ period, zikrId, onChange }: { period: Period; zikrId: number; onChange: () => void }) {
  const list = adhkarFor(period);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [counts, setCounts] = useState<Record<number, number>>({});

  const load = useCallback(async () => {
    const d = await getDb();
    const rows = await d.getAllAsync<{ item_id: number; count: number }>(
      'SELECT item_id,count FROM adhkar_log WHERE date=? AND period=?', [today(), period]);
    setCounts(Object.fromEntries(rows.map(r => [r.item_id, r.count])));
  }, [period]);
  useEffect(() => { load(); }, [load]);

  const doneN = list.filter(x => (counts[x.id] ?? 0) >= x.count).length;
  const all = doneN === list.length;

  const set = async (it: Dhikr, next: number) => {
    const v = Math.max(0, next);
    const merged = { ...counts, [it.id]: v };
    setCounts(merged);
    if (v >= it.count && (counts[it.id] ?? 0) < it.count) Vibration.vibrate([0, 25, 60, 25]); else if (v > (counts[it.id] ?? 0)) Vibration.vibrate(8);
    const d = await getDb();
    await d.runAsync(
      `INSERT INTO adhkar_log (date,period,item_id,count,updated_at) VALUES (?,?,?,?,?)
       ON CONFLICT(date,period,item_id) DO UPDATE SET count=excluded.count, updated_at=excluded.updated_at`,
      [today(), period, it.id, v, Date.now()]);
    // the whole set counts as one zikr on the Home ring once every dhikr is complete
    const complete = list.every(x => (merged[x.id] ?? 0) >= x.count);
    await d.runAsync(
      `INSERT INTO zikr_log (item_id,date,count) VALUES (?,?,?)
       ON CONFLICT(item_id,date) DO UPDATE SET count=excluded.count`, [zikrId, today(), complete ? 1 : 0]);
    onChange();
    if (v >= it.count && (counts[it.id] ?? 0) < it.count) {
      const nxt = list.findIndex((x, i) => i > list.indexOf(it) && (merged[x.id] ?? 0) < x.count);
      if (nxt >= 0) setTimeout(() => setIdx(nxt), 350);
    }
  };

  return (
    <View style={s.card}>
      <Pressable onPress={() => setOpen(o => !o)} style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{period === 'morning' ? tr('Morning adhkar') : tr('Evening adhkar')}</Text>
          <Text style={s.sub}>{doneN} / {list.length} {tr('done')}{all ? '  ✓' : ''}  ·  {open ? tr('tap to close') : tr('tap to open')}</Text>
        </View>
        <Text style={s.ar}>{period === 'morning' ? 'أذكار الصباح' : 'أذكار المساء'}</Text>
        <View style={s.chevBox}><Text style={s.chev}>{open ? '▴' : '▾'}</Text></View>
      </Pressable>
      <View style={s.bar}><View style={[s.fill, { width: `${(doneN / list.length) * 100}%` }, all && { backgroundColor: C.gold }]} /></View>

      {open && (() => {
        const it = list[idx];
        const c = counts[it.id] ?? 0;
        const ok = c >= it.count;
        const text = period === 'evening' && it.arPM ? it.arPM : it.ar;
        const go = (n: number) => setIdx(Math.min(list.length - 1, Math.max(0, n)));
        return (
          <View style={s.item}>
            <View style={s.itemHead}>
              <Pressable onPress={() => go(idx - 1)} disabled={idx === 0} style={[s.nav, idx === 0 && { opacity: 0.3 }]}><Text style={s.navT}>‹</Text></Pressable>
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text style={s.title} numberOfLines={2}>{it.title}</Text>
                <Text style={s.idx}>{idx + 1} / {list.length}</Text>
              </View>
              <Pressable onPress={() => go(idx + 1)} disabled={idx === list.length - 1} style={[s.nav, idx === list.length - 1 && { opacity: 0.3 }]}><Text style={s.navT}>›</Text></Pressable>
            </View>
            <ScrollView style={s.textBox} nestedScrollEnabled showsVerticalScrollIndicator>
              <Text style={s.text}>{text}</Text>
            </ScrollView>
            <Text style={s.count}>{c} / {it.count}{ok ? '  ✓' : ''}</Text>
            <View style={s.bar}><View style={[s.fill, { width: `${Math.min(100, (c / it.count) * 100)}%` }, ok && { backgroundColor: C.gold }]} /></View>
            <View style={s.btns}>
              <Pressable onPress={() => set(it, 0)} style={s.ghost}><Text style={s.ghostT}>↺</Text></Pressable>
              <Pressable onPress={() => set(it, c - 1)} style={s.ghost}><Text style={s.ghostT}>−1</Text></Pressable>
              <View style={{ flex: 1 }} />
              {it.count >= 10 && <Pressable onPress={() => set(it, Math.min(it.count, c + 10))} style={s.soft}><Text style={s.softT}>+10</Text></Pressable>}
              <Pressable onPress={() => set(it, c + 1)} style={s.main}><Text style={s.mainT}>+1</Text></Pressable>
            </View>
          </View>
        );
      })()}
      {open && <Text style={s.note}>Counts follow the sunnah narrations in Hisn al-Muslim.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: C.line, marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 15, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.mute, marginTop: 2 },
  ar: { fontSize: 20, color: C.night },
  chevBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  chev: { color: C.night, fontSize: 16, textAlign: 'center' },
  bar: { height: 6, borderRadius: 3, backgroundColor: '#E9E1CB', marginTop: 10, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: C.sage },
  item: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  nav: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  navT: { fontSize: 24, color: C.night, marginTop: -3 },
  textBox: { maxHeight: 150, marginTop: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  idx: { fontSize: 11, color: C.mute, marginTop: 2 },
  title: { fontSize: 13, fontWeight: '600', color: C.ink, textAlign: 'center' },
  text: { fontSize: 20, lineHeight: 36, color: C.night, textAlign: 'right', writingDirection: 'rtl' },
  count: { fontSize: 12, color: C.mute, marginTop: 8 },
  btns: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  ghost: { minWidth: 48, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  ghostT: { color: C.mute, fontSize: 15 },
  soft: { height: 44, borderRadius: 22, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  softT: { color: C.night, fontWeight: '700' },
  main: { height: 44, borderRadius: 22, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  mainT: { color: C.gold, fontWeight: '700', fontSize: 16 },
  note: { fontSize: 11, color: C.mute, marginTop: 14, lineHeight: 16 },
});
