import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useUI } from '../lib/ui';
import { quranState, markQuranRead, undoQuranRead, syncQuranReminder } from '../lib/quran';
import { dateKey } from '../lib/dates';
import { C } from '../lib/theme';
import QuranReader from './QuranReader';
import { getPos, todayAyahs } from '../lib/quranReader';
import { tr } from '../lib/i18n';
import { SURAHS } from '../data/quran';

const TOTAL = 6236;

export default function QuranCard() {
  const { version, bump } = useUI();
  const [st, setSt] = useState({ read: false, undoable: false });
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState(0);
  const [pos, setPos] = useState({ s: 1, a: 1 });
  const [pct, setPct] = useState(0);

  const refresh = async () => {
    const p = await getPos(); const n = await todayAyahs();
    setPos(p); setToday(n);
    let before = 0;
    for (let i = 0; i < p.s - 1; i++) before += SURAHS[i].count;
    setPct(Math.min(100, Math.round(((before + p.a - 1) / TOTAL) * 100)));
  };
  useEffect(() => { quranState(dateKey()).then(setSt); refresh(); }, [version]);

  const mark = async () => { await markQuranRead(dateKey()); bump(); };
  const undo = async () => { await undoQuranRead(dateKey()); await syncQuranReminder().catch(() => {}); bump(); };
  const sur = SURAHS[pos.s - 1];

  return (
    <View style={s.card}>
      {/* soft decorative circles */}
      <View style={s.c1} /><View style={s.c2} />
      <Text style={s.star}>۞</Text>

      <View style={s.top}>
        <View style={{ flex: 1 }}>
          <Text style={s.kicker}>{tr("Qur'an").toUpperCase()}</Text>
          <Text style={s.title}>القرآن الكريم</Text>
        </View>
        <View style={[s.badge, st.read && s.badgeOn]}>
          <Text style={[s.badgeT, st.read && { color: C.night }]}>{st.read ? 'Read today ✓' : 'Not read yet'}</Text>
        </View>
      </View>

      <View style={s.glass}>
        <Text style={s.glassL}>CONTINUE FROM</Text>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.surah}>{sur.tr}</Text>
            <Text style={s.sub}>{sur.en}  ·  Ayah {pos.a} of {sur.count}</Text>
          </View>
          <Text style={s.surAr}>{sur.ar}</Text>
        </View>
        <View style={s.track}><View style={[s.fill, { width: `${Math.max(2, pct)}%` }]} /></View>
        <View style={s.rowBetween}>
          <Text style={s.mini}>{pct}% of the Qur'an</Text>
          <Text style={s.mini}>{today} ayah{today === 1 ? '' : 's'} today</Text>
        </View>
      </View>

      <View style={s.actions}>
        <Pressable onPress={() => setOpen(true)} style={s.primary}>
          <Text style={s.primaryT}>{tr("Open reader  ›")}</Text>
        </Pressable>
        {!st.read && (
          <Pressable onPress={mark} style={s.second}><Text style={s.secondT}>{tr("Read ✓")}</Text></Pressable>
        )}
        {st.read && st.undoable && (
          <Pressable onPress={undo} style={s.second}><Text style={s.secondT}>{tr("Undo")}</Text></Pressable>
        )}
      </View>
      <QuranReader visible={open} onClose={() => { setOpen(false); bump(); }} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.night, borderRadius: 26, padding: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(201,162,39,0.45)' },
  c1: { position: 'absolute', width: 190, height: 190, borderRadius: 95, right: -60, top: -70, backgroundColor: 'rgba(201,162,39,0.10)' },
  c2: { position: 'absolute', width: 140, height: 140, borderRadius: 70, left: -50, bottom: -60, backgroundColor: 'rgba(143,184,160,0.10)' },
  star: { position: 'absolute', right: 16, bottom: 6, fontSize: 90, color: 'rgba(201,162,39,0.10)' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  kicker: { color: C.sage, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  title: { color: C.gold, fontSize: 28, marginTop: 2 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  badgeOn: { backgroundColor: C.gold, borderColor: C.gold },
  badgeT: { color: '#fff', fontSize: 12, fontWeight: '700' },
  glass: { marginTop: 14, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 18, padding: 14, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },
  glassL: { color: C.sage, fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  surah: { color: '#fff', fontSize: 19, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  surAr: { color: C.gold, fontSize: 26 },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.gold },
  mini: { color: 'rgba(255,255,255,0.65)', fontSize: 11 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  primary: { flex: 1.6, backgroundColor: C.gold, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  primaryT: { color: C.night, fontWeight: '800', fontSize: 15 },
  second: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  secondT: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
