import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking } from 'react-native';
import { usePrayerTimes } from '../lib/usePrayerTimes';
import { KEYS, NAMES, fmtTime, nextOf } from '../lib/prayerTimes';
import { dateKey } from '../lib/dates';
import { C } from '../lib/theme';

type PT = ReturnType<typeof usePrayerTimes>;

export default function NextPrayerCard({ pt }: { pt: PT }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { if (dateKey(new Date(now)) !== pt.dayKey) pt.reload(); }, [now]);

  if (!pt.today || !pt.tomorrow) {
    return (
      <View style={s.card}>
        <Text style={s.label}>Prayer times</Text>
        {pt.status === 'loading' && <Text style={s.msg}>Finding your location…</Text>}
        {(pt.status === 'denied' || pt.status === 'error') && (
          <>
            <Text style={s.msg}>
              {pt.status === 'denied'
                ? 'Allow location to get accurate prayer times. It stays on your phone.'
                : 'Could not get your location. Check that GPS is on and try again.'}
            </Text>
            <Pressable onPress={() => (pt.blocked ? Linking.openSettings() : pt.locate(true))} style={s.btn}>
              <Text style={s.btnT}>{pt.blocked ? 'Open settings' : 'Allow location'}</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const next = nextOf(pt.today, pt.tomorrow, now);
  const diff = Math.max(0, next.time.getTime() - now);
  const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), sec = Math.floor((diff % 60000) / 1000);
  const left = h > 0 ? `${h}h ${m}m` : `${m}m ${sec}s`;
  const friday = new Date(now).getDay() === 5;
  const name = (k: (typeof KEYS)[number]) => (k === 'dhuhr' && friday ? "Jumu'ah" : NAMES[k].en);

  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Pressable onPress={() => pt.locate(true)} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[s.label, { flexShrink: 1 }]} numberOfLines={1}>Next prayer{pt.place ? `  ·  ${pt.place}` : ''}</Text>
            <Text style={[s.label, { marginLeft: 6 }]}>{pt.busy ? 'updating…' : '↻'}</Text>
          </Pressable>
          <Text style={s.name} numberOfLines={1}>{name(next.key)}  <Text style={s.ar}>{NAMES[next.key].ar}</Text></Text>
        </View>
        <View style={{ alignItems: 'flex-end', flexShrink: 0, marginLeft: 12 }}>
          <Text style={s.time}>{fmtTime(next.time)}</Text>
          <Text style={s.left}>in {left}</Text>
        </View>
      </View>
      <View style={s.row}>
        {KEYS.map(k => (
          <View key={k} style={[s.chip, k === next.key && s.chipOn]}>
            <Text style={[s.cn, k === next.key && { color: C.night }]}>{name(k)}</Text>
            <Text style={[s.ct, k === next.key && { color: C.night, fontWeight: '700' }]}>{fmtTime(pt.today![k]).replace(' ', '\n')}</Text>
          </View>
        ))}
      </View>
      <Text style={s.sun}>Sunrise {fmtTime(pt.today.sunrise)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.night2, borderRadius: 22, padding: 16, gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: C.goldSoft, fontSize: 12 },
  name: { color: '#fff', fontSize: 24, fontWeight: '700', marginTop: 2 },
  ar: { color: C.gold, fontSize: 22, fontWeight: '400' },
  time: { color: C.gold, fontSize: 24, fontWeight: '700' },
  left: { color: '#fff', fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  chipOn: { backgroundColor: C.gold },
  cn: { color: C.goldSoft, fontSize: 10 },
  ct: { color: '#fff', fontSize: 11, textAlign: 'center', marginTop: 2 },
  sun: { color: C.goldSoft, fontSize: 12 },
  msg: { color: '#fff', fontSize: 14 },
  btn: { backgroundColor: C.gold, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  btnT: { color: C.night, fontWeight: '700' },
});
