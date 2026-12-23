import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, StatusBar, Switch, Share } from 'react-native';
import { getDb, rangeData } from '../db';
import { buildReport, daysBetween, Period } from '../lib/reportEngine';
import { dateKey, rangeFor, shift, labelFor, parseKey } from '../lib/dates';
import { exportPdf, summaryText } from '../lib/reportExport';
import { usePrivacy, mask } from '../lib/privacy';
import { C } from '../lib/theme';
import Reflections from './Reflections';
import QadaSummary from './QadaSummary';
import { tr } from '../lib/i18n';
import QuranReport from './QuranReport';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: 'Day' }, { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' }, { key: 'year', label: 'Year' },
];
const FARD = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
const PRAYED = ['on_time', 'late', 'jamaah'];
const heat = (n: number) => (n >= 5 ? C.gold : n >= 3 ? C.sage : n >= 1 ? '#CFE0D4' : C.line);

export default function Reports() {
  const { discreet } = usePrivacy();
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(new Date());
  const [hide, setHide] = useState(true);
  const [rep, setRep] = useState<any>(null);
  const [perPrayer, setPerPrayer] = useState<{ label: string; n: number }[]>([]);
  const [zikrTop, setZikrTop] = useState<{ name: string; count: number }[]>([]);
  const [days, setDays] = useState(1);
  const [busy, setBusy] = useState(false);

  const { start, end } = rangeFor(period, anchor);
  const tk = dateKey();
  const effEnd = end > tk ? tk : end;
  const label = labelFor(period, start, end);
  const canNext = rangeFor(period, shift(anchor, period, 1)).start <= tk;

  useEffect(() => {
    let alive = true;
    (async () => {
      const db = await getDb();
      const data = await rangeData(start, effEnd);
      const cats = await db.getAllAsync<any>('SELECT id,name FROM category');
      const items = await db.getAllAsync<any>('SELECT id,name FROM zikr_item');
      const catNames = Object.fromEntries(cats.map((c: any) => [c.id, c.name]));
      const n = daysBetween(start, effEnd);
      const r = buildReport(period, start, effEnd, data, catNames);

      const pp = FARD.map(([k, l]) => ({
        label: l,
        n: data.prayers.filter((p: any) => p.prayer === k && PRAYED.includes(p.status)).length,
      }));
      const totals: Record<number, number> = {};
      data.zikr.forEach((z: any) => { totals[z.item_id] = (totals[z.item_id] ?? 0) + z.count; });
      const top = items.map((i: any) => ({ name: i.name, count: totals[i.id] ?? 0 }))
        .filter((i: any) => i.count > 0).sort((a: any, b: any) => b.count - a.count).slice(0, 3);

      if (alive) { setRep(r); setPerPrayer(pp); setZikrTop(top); setDays(n); }
    })();
    return () => { alive = false; };
  }, [period, start, effEnd]);

  const doPdf = async () => { setBusy(true); try { await exportPdf(rep, label, hide, { period, start, end: effEnd }); } finally { setBusy(false); } };
  const doText = () => Share.share({ message: summaryText(rep, label, hide) });

  // heatmap days
  const cells: { key: string; n: number; future: boolean; d: number }[] = [];
  if (rep && period !== 'day') {
    for (let d = parseKey(start); dateKey(d) <= end; d.setDate(d.getDate() + 1)) {
      const k = dateKey(d);
      cells.push({ key: k, n: rep.perDay[k] ?? 0, future: k > tk, d: d.getDate() });
    }
  }
  const big = period !== 'year';
  const top = (StatusBar.currentHeight ?? 44) + 12;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <View style={[s.header, { paddingTop: top }]}>
        <Text style={s.h1}>{tr("Reflection")}</Text>
        <View style={s.seg}>
          {PERIODS.map(p => (
            <Pressable key={p.key} onPress={() => { setPeriod(p.key); setAnchor(new Date()); }}
              style={[s.segBtn, period === p.key && { backgroundColor: C.gold }]}>
              <Text style={[s.segT, period === p.key && { color: C.night, fontWeight: '700' }]}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.nav}>
          <Pressable onPress={() => setAnchor(shift(anchor, period, -1))} style={s.navBtn}><Text style={s.navT}>‹</Text></Pressable>
          <Text style={s.label}>{label}</Text>
          <Pressable disabled={!canNext} onPress={() => setAnchor(shift(anchor, period, 1))}
            style={[s.navBtn, !canNext && { opacity: 0.3 }]}><Text style={s.navT}>›</Text></Pressable>
        </View>
      </View>

      {!rep ? null : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
          <View style={s.tone}><Text style={s.toneT}>{rep.tone}</Text></View>

          <View style={s.grid}>
            <Tile n={`${rep.prayerRate}%`} l="Prayer consistency" />
            <Tile n={rep.streak} l="Day streak" />
            <Tile n={rep.zikrTotal} l="Zikr total" />
            <Tile n={discreet ? '•' : rep.sawaabCount} l={mask('Good deeds', discreet)} />
          </View>

          <View style={s.card}>
            <Text style={s.title}>{tr("Prayer consistency")}</Text>
            {perPrayer.map(p => (
              <View key={p.label} style={s.pr}>
                <Text style={s.prL}>{p.label}</Text>
                <View style={s.bar}><View style={[s.fill, { width: `${Math.min(100, (p.n / days) * 100)}%` }]} /></View>
                <Text style={s.prN}>{p.n}/{days}</Text>
              </View>
            ))}
            <Text style={s.hint}>On time or Jama'ah: {rep.onTime}  ·  In Jama'ah: {rep.jamaah}</Text>
          </View>

          {period !== 'day' && (
            <View style={s.card}>
              <Text style={s.title}>{tr("Prayer heatmap")}</Text>
              <View style={s.heatWrap}>
                {cells.map(c => (
                  <View key={c.key} style={[big ? s.cellBig : s.cellSm, { backgroundColor: heat(c.n), opacity: c.future ? 0.35 : 1 }]}>
                    {big && <Text style={[s.cellT, c.n >= 5 && { color: '#fff' }]}>{c.d}</Text>}
                  </View>
                ))}
              </View>
              <Text style={s.hint}>Gold: all five  ·  Green: some  ·  Pale: none logged</Text>
            </View>
          )}

          <View style={s.card}>
            <Text style={s.title}>{mask('Good deeds and awareness', discreet)}</Text>
            {rep.balance === null || discreet ? (
              <Text style={s.hint}>{discreet ? 'Hidden in discreet mode.' : 'No entries in this period yet.'}</Text>
            ) : (
              <>
                <View style={s.balance}>
                  <View style={{ flex: rep.sawaabCount, backgroundColor: C.sage }} />
                  <View style={{ flex: rep.gunahCount || 0.0001, backgroundColor: '#BDB8D3' }} />
                </View>
                <Text style={s.hint}>
                  {rep.sawaabCount} good deeds  ·  {rep.gunahCount} awareness notes  ·  istighfar made on {rep.recovered}
                </Text>
              </>
            )}
          </View>

          {zikrTop.length > 0 && (
            <View style={s.card}>
              <Text style={s.title}>{tr("Zikr")}</Text>
              {zikrTop.map(z => (
                <View key={z.name} style={s.rowB}><Text style={s.item}>{z.name}</Text><Text style={s.itemN}>{z.count}</Text></View>
              ))}
            </View>
          )}

          {rep.strongest.length > 0 && (
            <View style={s.card}>
              <Text style={s.title}>{tr("Strongest habits")}</Text>
              {rep.strongest.map((t: string) => <Text key={t} style={s.item}>✦ {t}</Text>)}
            </View>
          )}

          {!discreet && rep.recurring.length > 0 && (
            <View style={s.card}>
              <Text style={s.title}>{tr("Worth noticing")}</Text>
              {rep.recurring.map(([n, c]: [string, number]) => (
                <View key={n} style={s.rowB}><Text style={s.item}>{n}</Text><Text style={s.itemN}>{c}×</Text></View>
              ))}
              <Text style={s.hint}>Awareness is the first step. Tawbah is always open.</Text>
            </View>
          )}

          <QuranReport start={start} end={effEnd} />

          <QadaSummary start={start} end={effEnd} />

          <Reflections start={start} end={effEnd} />

          <View style={[s.card, { backgroundColor: C.night2 }]}>
            <Text style={[s.title, { color: C.gold }]}>{tr("Gentle goals")}</Text>
            {rep.goals.map((g: string) => <Text key={g} style={s.goal}>✦ {g}</Text>)}
          </View>

          <View style={s.card}>
            <Text style={s.title}>{tr("Share")}</Text>
            <View style={s.rowB}>
              <Text style={[s.item, { flex: 1 }]}>Hide private notes (awareness, reflections)</Text>
              <Switch value={hide} onValueChange={setHide}
                trackColor={{ true: C.sage, false: C.line }} thumbColor={hide ? C.night : '#fff'} />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={doPdf} disabled={busy} style={[s.btn, { backgroundColor: C.night }]}>
                <Text style={[s.btnT, { color: C.gold }]}>{busy ? 'Preparing…' : 'Export PDF'}</Text>
              </Pressable>
              <Pressable onPress={doText} style={[s.btn, { backgroundColor: C.goldSoft }]}>
                <Text style={[s.btnT, { color: C.night }]}>{tr("Share summary")}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function Tile({ n, l }: { n: string | number; l: string }) {
  return (
    <View style={s.tile}>
      <Text style={s.tileN}>{n}</Text>
      <Text style={s.tileL}>{l}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.night, paddingHorizontal: 20, paddingBottom: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, gap: 12 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 18, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 15, alignItems: 'center' },
  segT: { color: '#fff', fontSize: 13 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  navT: { color: C.gold, fontSize: 22, marginTop: -2 },
  label: { color: C.goldSoft, fontSize: 14, fontWeight: '600' },

  tone: { backgroundColor: C.goldSoft, borderRadius: 18, padding: 14 },
  toneT: { color: C.night, fontSize: 14, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: C.line },
  tileN: { fontSize: 28, fontWeight: '700', color: C.night },
  tileL: { fontSize: 12, color: C.mute, marginTop: 2 },

  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, color: C.mute },
  pr: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prL: { width: 64, fontSize: 13, color: C.ink },
  prN: { width: 44, fontSize: 12, color: C.mute, textAlign: 'right' },
  bar: { flex: 1, height: 8, backgroundColor: C.line, borderRadius: 4 },
  fill: { height: 8, backgroundColor: C.sage, borderRadius: 4 },
  heatWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cellBig: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  cellSm: { width: 10, height: 10, borderRadius: 2.5 },
  cellT: { fontSize: 11, color: C.ink },
  balance: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden' },
  rowB: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { fontSize: 14, color: C.ink },
  itemN: { fontSize: 14, fontWeight: '700', color: C.night },
  goal: { color: '#fff', fontSize: 14, lineHeight: 20 },
  btn: { flex: 1, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  btnT: { fontWeight: '700', fontSize: 14 },
});
