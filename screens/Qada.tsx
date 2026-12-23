import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, StatusBar, TextInput, Switch } from 'react-native';
import { QKEYS, getOwed, adjustQada, addToAll, qadaStats, recentLog } from '../lib/qada';
import { NAMES } from '../lib/prayerTimes';
import { getSetting, setSetting } from '../lib/settings';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { parseKey } from '../lib/dates';
import { tr } from '../lib/i18n';
import { C } from '../lib/theme';

const SRC: Record<string, string> = {
  prayed: 'Made up', manual: 'Adjusted', bulk: 'Added', missed: 'Marked missed', undo: 'Missed undone',
};

function paceText(total: number, made30: number) {
  if (total === 0) return 'Nothing owed right now. Alhamdulillah.';
  if (made30 === 0) return 'Even one qada prayer a day adds up. Start with the one that is easiest today.';
  const perDay = made30 / 30;
  const days = Math.ceil(total / perDay);
  const when = days > 730 ? `${(days / 365).toFixed(1)} years` : days > 60 ? `${Math.round(days / 30)} months` : `${days} days`;
  return `At about ${perDay.toFixed(1)} a day, you would finish in around ${when}, in shaa Allah.`;
}

export default function Qada() {
  const kb = useKeyboardHeight();
  const [owed, setOwed] = useState<Record<string, number>>({});
  const [stats, setStats] = useState({ madeAll: 0, made7: 0, made30: 0 });
  const [log, setLog] = useState<Awaited<ReturnType<typeof recentLog>>>([]);
  const [auto, setAuto] = useState(true);
  const [days, setDays] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setOwed(await getOwed());
    setStats(await qadaStats());
    setLog(await recentLog(6));
  }, []);
  useEffect(() => {
    load();
    (async () => setAuto((await getSetting('qada_auto', '1')) === '1'))();
  }, [load]);

  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };
  const act = async (k: string, delta: number, source: string) => { await adjustQada(k, delta, source); load(); };
  const bulk = async () => {
    const n = parseInt(days, 10);
    if (!n || n < 1 || n > 36500) return say('Enter a number of days between 1 and 36500.');
    await addToAll(n);
    setDays('');
    say(`Added ${n} to each of the five prayers.`);
    load();
  };

  const total = QKEYS.reduce((a, k) => a + (owed[k] ?? 0), 0);
  const pct = stats.madeAll + total > 0 ? stats.madeAll / (stats.madeAll + total) : 0;
  const top = (StatusBar.currentHeight ?? 44) + 12;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <View style={[s.header, { paddingTop: top }]}>
        <Text style={s.h1}>{tr("Qada")}</Text>
        <Text style={s.sub}>Make up missed prayers, one at a time</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 + kb }} keyboardShouldPersistTaps="handled">
        <View style={s.hero}>
          <Text style={s.heroN}>{total}</Text>
          <Text style={s.heroL}>prayers to make up</Text>
          <View style={s.bar}><View style={[s.fill, { width: `${pct * 100}%` }]} /></View>
          <Text style={s.heroS}>{stats.madeAll} made up so far  ·  {stats.made7} this week</Text>
          <Text style={s.pace}>{paceText(total, stats.made30)}</Text>
        </View>

        {QKEYS.map(k => (
          <View key={k} style={s.card}>
            <View style={s.top}>
              <Text style={s.name}>{NAMES[k].en}  <Text style={s.ar}>{NAMES[k].ar}</Text></Text>
              <Text style={s.count}>{owed[k] ?? 0}</Text>
            </View>
            <View style={s.btns}>
              <Pressable onPress={() => act(k, -1, 'manual')} style={s.ghost}><Text style={s.ghostT}>−</Text></Pressable>
              <Pressable onPress={() => act(k, 1, 'manual')} style={s.ghost}><Text style={s.ghostT}>+1</Text></Pressable>
              <Pressable onPress={() => act(k, 10, 'manual')} style={s.ghost}><Text style={s.ghostT}>+10</Text></Pressable>
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => act(k, -1, 'prayed')} disabled={(owed[k] ?? 0) === 0}
                style={[s.main, (owed[k] ?? 0) === 0 && { backgroundColor: '#ECE6D3' }]}>
                <Text style={[s.mainT, (owed[k] ?? 0) === 0 && { color: C.mute }]}>{tr("I prayed one")}</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <View style={s.card}>
          <Text style={s.title}>Add past missed prayers</Text>
          <Text style={s.hint}>Estimate how many days of prayers you missed. This adds that many to each of the five. You can fine-tune each prayer above.</Text>
          <View style={s.row}>
            <TextInput value={days} onChangeText={setDays} keyboardType="number-pad" placeholder="Days, e.g. 90"
              placeholderTextColor={C.mute} style={[s.input, { flex: 1 }]} />
            <Pressable onPress={bulk} style={s.add}><Text style={s.addT}>Add to all five</Text></Pressable>
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.item}>Add automatically</Text>
              <Text style={s.hint}>When I mark a prayer as Missed on Home</Text>
            </View>
            <Switch value={auto} onValueChange={v => { setAuto(v); setSetting('qada_auto', v ? '1' : '0'); }}
              trackColor={{ true: C.sage, false: C.line }} thumbColor={auto ? C.night : '#fff'} />
          </View>
        </View>

        {log.length > 0 && (
          <View style={s.card}>
            <Text style={s.title}>{tr("Recent")}</Text>
            {log.map((r, i) => (
              <View key={i} style={s.logRow}>
                <Text style={s.item}>
                  {parseKey(r.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}  ·  {NAMES[r.prayer as keyof typeof NAMES]?.en ?? r.prayer}
                </Text>
                <Text style={s.hint}>{SRC[r.source] ?? r.source}  {r.delta > 0 ? `+${r.delta}` : r.delta}</Text>
              </View>
            ))}
          </View>
        )}
        {!!msg && <Text style={s.msg}>{msg}</Text>}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.night, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700' },
  sub: { color: C.goldSoft, fontSize: 12, marginTop: 2 },
  hero: { backgroundColor: C.night2, borderRadius: 22, padding: 18, gap: 6, alignItems: 'center' },
  heroN: { color: C.gold, fontSize: 48, fontWeight: '700' },
  heroL: { color: '#fff', fontSize: 14, marginTop: -6 },
  bar: { alignSelf: 'stretch', height: 8, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 4, marginTop: 8 },
  fill: { height: 8, backgroundColor: C.gold, borderRadius: 4 },
  heroS: { color: C.goldSoft, fontSize: 12 },
  pace: { color: '#fff', fontSize: 13, textAlign: 'center', marginTop: 4 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  ar: { fontSize: 20, color: C.gold, fontWeight: '400' },
  count: { fontSize: 30, fontWeight: '700', color: C.night },
  btns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ghost: { paddingHorizontal: 14, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  ghostT: { color: C.mute, fontWeight: '600', fontSize: 14 },
  main: { paddingHorizontal: 18, height: 42, borderRadius: 21, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' },
  mainT: { color: C.gold, fontWeight: '700', fontSize: 14 },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, color: C.mute },
  item: { fontSize: 14, color: C.ink, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, color: C.ink, fontSize: 15 },
  add: { backgroundColor: C.goldSoft, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 14 },
  addT: { color: C.night, fontWeight: '700', fontSize: 13 },
  logRow: { flexDirection: 'row', justifyContent: 'space-between' },
  msg: { fontSize: 13, color: C.night, textAlign: 'center' },
});
