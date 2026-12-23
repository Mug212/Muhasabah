import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet, Modal, TextInput, Vibration,
  Switch, StatusBar, useWindowDimensions, KeyboardAvoidingView, Platform,
} from 'react-native';
import Svg, { Circle, Rect, G } from 'react-native-svg';
import { getDb, setPrayer } from '../db';
import { usePrivacy, mask } from '../lib/privacy';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePrayerTimes } from '../lib/usePrayerTimes';
import { fmtTime, Key, compute } from '../lib/prayerTimes';
import NextPrayerCard from './NextPrayerCard';
import CheckInCard from './CheckInCard';
import QuranCard from './QuranCard';
import AdhkarCard from './AdhkarCard';
import GuidanceCard from './GuidanceCard';
import { Guide, guideFor, guideForPrayer } from '../lib/guidance';
import { getSetting } from '../lib/settings';
import { useUI } from '../lib/ui';
import { cancelPrayerPending } from '../lib/notifActions';
import { tr } from '../lib/i18n';
import { syncQadaOnStatus } from '../lib/qada';

// ---------- theme ----------
const C = {
  night: '#0E3B38', night2: '#14524C', gold: '#C9A227', goldSoft: '#F0E3B2',
  cream: '#F6F0E1', card: '#FFFCF4', ink: '#1E2B29', mute: '#7C8A86',
  sage: '#8FB8A0', line: '#E9E0C9',
};

const PRAYERS = [
  { key: 'fajr', en: 'Fajr', ar: 'الفجر' },
  { key: 'dhuhr', en: 'Dhuhr', ar: 'الظهر' },
  { key: 'asr', en: 'Asr', ar: 'العصر' },
  { key: 'maghrib', en: 'Maghrib', ar: 'المغرب' },
  { key: 'isha', en: 'Isha', ar: 'العشاء' },
];

const STATUS = [
  { key: 'on_time', label: 'On time', color: '#9DBFA3' },
  { key: 'jamaah', label: "In Jama'ah", color: '#4F9A7D' },
  { key: 'late', label: 'Late / Qada', color: '#E6CF9A' },
  { key: 'missed', label: 'Missed', color: '#BDB8D3' },
];
const DONE = ['on_time', 'jamaah', 'late'];

const ZIKR_AR: Record<string, string> = {
  'Morning adhkar': 'أذكار الصباح',
  'Evening adhkar': 'أذكار المساء',
  SubhanAllah: 'سُبْحَانَ اللّٰه',
  Alhamdulillah: 'الْحَمْدُ لِلّٰه',
  'Allahu Akbar': 'اللّٰهُ أَكْبَر',
  Istighfar: 'أَسْتَغْفِرُ اللّٰه',
  Durood: 'اللّٰهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّد',
};

const AYAT = [
  { ar: 'فَاذْكُرُونِي أَذْكُرْكُمْ', en: 'So remember Me; I will remember you.', ref: 'Al-Baqarah 2:152' },
  { ar: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', en: 'Verily, in the remembrance of Allah do hearts find rest.', ref: "Ar-Ra'd 13:28" },
  { ar: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', en: 'Indeed, with hardship comes ease.', ref: 'Ash-Sharh 94:5' },
  { ar: 'وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ', en: 'Seek help through patience and prayer.', ref: 'Al-Baqarah 2:45' },
  { ar: 'لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ', en: 'Do not despair of the mercy of Allah.', ref: 'Az-Zumar 39:53' },
];

const dateKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// ---------- small visuals ----------
function Stars({ w, h }: { w: number; h: number }) {
  const items: React.ReactNode[] = [];
  const step = 46;
  for (let y = 0; y < h + step; y += step) {
    for (let x = ((y / step) % 2) * (step / 2); x < w + step; x += step) {
      items.push(
        <G key={`${x}-${y}`} opacity={0.14}>
          <Rect x={x - 9} y={y - 9} width={18} height={18} fill="none" stroke={C.gold} strokeWidth={1} />
          <Rect x={x - 9} y={y - 9} width={18} height={18} fill="none" stroke={C.gold} strokeWidth={1}
            rotation={45} origin={`${x},${y}`} />
        </G>
      );
    }
  }
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill}>{items}</Svg>;
}

function Ring({ pct, size = 88 }: { pct: number; size?: number }) {
  const r = (size - 12) / 2, c = 2 * Math.PI * r, m = size / 2;
  return (
    <Svg width={size} height={size}>
      <Circle cx={m} cy={m} r={r} stroke="rgba(255,255,255,0.18)" strokeWidth={8} fill="none" />
      <Circle cx={m} cy={m} r={r} stroke={C.gold} strokeWidth={8} fill="none" strokeLinecap="round"
        strokeDasharray={`${c}`} strokeDashoffset={c * (1 - Math.min(1, pct))}
        rotation={-90} origin={`${m},${m}`} />
    </Svg>
  );
}

// ---------- screen ----------
type Cat = { id: number; name: string };
type ZikrRow = { id: number; name: string; target: number; count: number; arabic?: string | null };

export default function Dashboard() {
  const { width } = useWindowDimensions();
  const kb = useKeyboardHeight();
  const bottom = useSafeAreaInsets().bottom;
  const pt = usePrayerTimes();
  const { discreet, toggleDiscreet } = usePrivacy();
  const [status, setStatus] = useState<Record<string, string>>({});
  const [zikr, setZikr] = useState<ZikrRow[]>([]);
  const [counts, setCounts] = useState({ sawaab: 0, gunah: 0 });
  const [week, setWeek] = useState<{ key: string; label: string; n: number }[]>([]);
  const [streak, setStreak] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [hijri, setHijri] = useState(false);
  const [toast, setToast] = useState('');

  const [sheet, setSheet] = useState<null | 'sawaab' | 'gunah'>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [cat, setCat] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [istighfar, setIstighfar] = useState(false);

  const say = (t: string) => { setToast(t); setTimeout(() => setToast(''), 2600); };
  const uiVersion = useUI(u => u.version);
  const [guide, setGuide] = useState<{ g: Guide; msg?: string } | null>(null);
  const showGuide = async (g: Guide | null, msg?: string) => {
    if (g && (await getSetting('guide_on', '1')) === '1') { setToast(''); setGuide({ g, msg }); }
  };

  // re-checks the time lock every 30s so a prayer unlocks while the app is open
  const [nowMs, setNowMs] = useState(Date.now());
  // A prayer stays open from its start until the next Fajr. So between midnight and Fajr
  // you are still logging yesterday's prayers.
  const prevDay = !!pt.today && nowMs < (pt.today as any).fajr.getTime();
  const pDate = prevDay ? dateKey(new Date(nowMs - 86400000)) : dateKey();
  const pDateRef = React.useRef(pDate);
  pDateRef.current = pDate;
  const [later, setLater] = useState<Record<string, number>>({});
  const [askOn, setAskOn] = useState(true);
  const [askMin, setAskMin] = useState(30);
  useEffect(() => {
    (async () => {
      setAskOn((await getSetting('pt_ask', '1')) === '1');
      setAskMin(parseInt(await getSetting('pt_ask_min', '30'), 10) || 30);
    })();
  }, [uiVersion]);
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 30000); return () => clearInterval(t); }, []);

  const load = useCallback(async () => {
    const db = await getDb();
    const d = dateKey();
    const p = await db.getAllAsync<any>('SELECT prayer,status FROM prayer_log WHERE date=?', [pDateRef.current]);
    setStatus(Object.fromEntries(p.map(r => [r.prayer, r.status])));
    setZikr(await db.getAllAsync<ZikrRow>(
      `SELECT i.id,i.name,i.target,i.arabic,COALESCE(l.count,0) count FROM zikr_item i
       LEFT JOIN zikr_log l ON l.item_id=i.id AND l.date=? WHERE i.archived=0 ORDER BY i.id`, [d]));
    const s = await db.getFirstAsync<any>('SELECT COUNT(*) c FROM sawaab_log WHERE date=?', [d]);
    const g = await db.getFirstAsync<any>('SELECT COUNT(*) c FROM gunah_log WHERE date=?', [d]);
    setCounts({ sawaab: s?.c ?? 0, gunah: g?.c ?? 0 });

    const rows = await db.getAllAsync<{ date: string; n: number }>(
      `SELECT date, COUNT(*) n FROM prayer_log
       WHERE status IN ('on_time','late','jamaah') AND prayer IN ('fajr','dhuhr','asr','maghrib','isha')
       GROUP BY date`);
    const map: Record<string, number> = Object.fromEntries(rows.map(r => [r.date, r.n]));
    const wk = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      wk.push({ key: dateKey(dt), label: dt.toLocaleDateString('en-GB', { weekday: 'narrow' }), n: map[dateKey(dt)] ?? 0 });
    }
    setWeek(wk);
    let st = 0;
    for (let i = 0; i < 365; i++) {
      const dt = new Date(); dt.setDate(dt.getDate() - i);
      if ((map[dateKey(dt)] ?? 0) === 5) st++;
      else if (i === 0) continue;
      else break;
    }
    setStreak(st);
  }, []);
  useEffect(() => { load(); }, [load, uiVersion, pDate]);

  // prayers
  const choose = async (p: string, st: string) => {
    const prev = status[p];
    let prayMsg: string | undefined;
    // a prayer can't be logged before its time starts
    const startAt = prevDay ? undefined : pt.today?.[p as Key];
    if (st !== 'clear' && startAt && Date.now() < startAt.getTime()) {
      say(`${p[0].toUpperCase() + p.slice(1)} hasn't started yet. It opens at ${fmtTime(startAt)}.`);
      setOpen(null);
      return;
    }
    if (st === 'clear') {
      const db = await getDb();
      await db.runAsync('DELETE FROM prayer_log WHERE date=? AND prayer=?', [pDate, p]);
    } else {
      await setPrayer(p, st, pDate);
      if (st === 'missed') say('Qada is always possible. Pray it when you can.');
      if (st === 'jamaah') say("Jama'ah carries extra reward.");
      prayMsg = st === 'missed' ? 'Qada is always possible. Pray it when you can.' : st === 'jamaah' ? "Jama'ah carries extra reward." : undefined;
    }
    await syncQadaOnStatus(prev, st, p);
    if (st !== 'clear') showGuide(guideForPrayer(st), prayMsg);
    cancelPrayerPending(pDate, p).catch(() => {});
    setOpen(null);
    load();
  };

  // zikr
  const adjust = async (id: number, delta: number) => {
    const item = zikr.find(z => z.id === id);
    if (!item) return;
    const next = Math.max(0, item.count + delta);
    setZikr(prev => prev.map(z => (z.id === id ? { ...z, count: next } : z)));
    if (delta > 0) {
      if (item.count < item.target && next >= item.target) { Vibration.vibrate([0, 30, 70, 30]); say(`${item.name} complete. Masha'Allah.`); }
      else Vibration.vibrate(8);
    }
    const db = await getDb();
    await db.runAsync(
      `INSERT INTO zikr_log (item_id,date,count) VALUES (?,?,?)
       ON CONFLICT(item_id,date) DO UPDATE SET count=MAX(0,count+?)`,
      [id, dateKey(), Math.max(0, delta), delta]);
  };
  const resetZikr = async (id: number) => {
    setZikr(prev => prev.map(z => (z.id === id ? { ...z, count: 0 } : z)));
    const db = await getDb();
    await db.runAsync('UPDATE zikr_log SET count=0 WHERE item_id=? AND date=?', [id, dateKey()]);
  };

  // add entry sheet
  const openSheet = async (type: 'sawaab' | 'gunah') => {
    const db = await getDb();
    setCats(await db.getAllAsync<Cat>('SELECT id,name FROM category WHERE type=? ORDER BY id', [type]));
    setCat(null); setNote(''); setIstighfar(false); setSheet(type);
  };
  const save = async () => {
    const db = await getDb();
    const catName = cats.find(c => c.id === cat)?.name;
    if (sheet === 'sawaab') {
      await db.runAsync(
        'INSERT INTO sawaab_log (date,category_id,title,note,logged_at) VALUES (?,?,?,?,?)',
        [dateKey(), cat, note.trim() || catName || 'Good deed', note.trim() || null, Date.now()]);
      say("Masha'Allah. May it be accepted.");
      showGuide(guideFor('sawaab', catName), "Masha'Allah. May it be accepted.");
    } else {
      await db.runAsync(
        'INSERT INTO gunah_log (date,category_id,note,istighfar_made,logged_at) VALUES (?,?,?,?,?)',
        [dateKey(), cat, note.trim() || null, istighfar ? 1 : 0, Date.now()]);
      say(istighfar ? 'May Allah accept your tawbah.' : 'Tawbah is always open. Say istighfar when ready.');
      showGuide(guideFor('gunah', catName), istighfar ? 'May Allah accept your tawbah.' : 'Tawbah is always open. Say istighfar when ready.');
    }
    setSheet(null);
    load();
  };

  // the prayer whose window is open now, not logged yet, and past the "ask" delay
  const due = (() => {
    if (!askOn || !pt.today || !pt.tomorrow) return null;
    const t: any = pt.today;
    if (prevDay) {
      if (!pt.coords || status.isha || later.isha > nowMs) return null;
      const y = compute(pt.coords, new Date(nowMs - 86400000), pt.cfg);
      return nowMs >= y.isha.getTime() + askMin * 60000 ? 'isha' : null;
    }
    const wins: [string, Date, Date][] = [
      ['fajr', t.fajr, t.sunrise], ['dhuhr', t.dhuhr, t.asr], ['asr', t.asr, t.maghrib],
      ['maghrib', t.maghrib, t.isha], ['isha', t.isha, (pt.tomorrow as any).fajr],
    ];
    for (const [k, a, b] of wins) {
      if (nowMs >= a.getTime() + askMin * 60000 && nowMs < b.getTime() && !status[k] && !(later[k] > nowMs)) return k;
    }
    return null;
  })();

  // derived
  const prayersDone = PRAYERS.filter(p => DONE.includes(status[p.key])).length;
  const zikrDone = zikr.filter(z => z.count >= z.target).length;
  const pct = (prayersDone + zikrDone) / (5 + zikr.length);
  const dateStr = new Date().toLocaleDateString(hijri ? 'en-u-ca-islamic' : 'en-GB',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const ayah = AYAT[Math.floor(Date.now() / 86400000) % AYAT.length];
  const top = (StatusBar.currentHeight ?? 44) + 12;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <StatusBar barStyle="light-content" backgroundColor={C.night} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        {/* header */}
        <View style={[s.header, { paddingTop: top }]}>
          <Stars w={width} h={320} />
          <View style={s.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={s.hi}>{tr("Assalamu alaikum")}</Text>
              <Pressable onPress={() => setHijri(h => !h)}>
                <Text style={s.date}>{dateStr}  ⇄</Text>
              </Pressable>
            </View>
            <Pressable onPress={toggleDiscreet} style={s.pill}>
              <Text style={s.pillT}>{discreet ? 'Discreet on' : 'Discreet'}</Text>
            </Pressable>
          </View>
          <Text style={s.bismillah}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
          <View style={s.heroRow}>
            <View style={{ width: 88, height: 88, alignItems: 'center', justifyContent: 'center' }}>
              <Ring pct={pct} />
              <Text style={s.ringT}>{Math.round(pct * 100)}%</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.heroTitle}>{tr("Today's progress")}</Text>
              <Text style={s.heroSub}>{prayersDone}/5 prayers  ·  {zikrDone}/{zikr.length} zikr done</Text>
              <Text style={s.streak}>✦ {streak}-day prayer streak</Text>
            </View>
          </View>
        </View>

        <View style={s.body}>
          <NextPrayerCard pt={pt} />

          {due && (
            <View style={s.ask}>
              <Text style={s.askQ}>Did you pray {PRAYERS.find(p => p.key === due)?.en}?</Text>
              <View style={s.askRow}>
                <Pressable onPress={() => choose(due, 'on_time')} style={[s.askBtn, { backgroundColor: C.night }]}>
                  <Text style={[s.askT, { color: C.gold }]}>{tr("Yes")}</Text>
                </Pressable>
                <Pressable onPress={() => choose(due, 'missed')} style={[s.askBtn, { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line }]}>
                  <Text style={[s.askT, { color: C.ink }]}>{tr("No")}</Text>
                </Pressable>
                <Pressable onPress={() => setLater(l => ({ ...l, [due]: Date.now() + 15 * 60000 }))} style={[s.askBtn, { backgroundColor: C.goldSoft }]}>
                  <Text style={[s.askT, { color: C.night }]}>{tr("Later")}</Text>
                </Pressable>
              </View>
            </View>
          )}

          <CheckInCard />
          <QuranCard />

          {/* ayah */}
          <View style={s.ayah}>
            <Text style={s.ayahAr}>{ayah.ar}</Text>
            <Text style={s.ayahEn}>{ayah.en}</Text>
            <Text style={s.ayahRef}>{ayah.ref}</Text>
          </View>

          {/* week */}
          <View style={s.card}>
            <Text style={s.title}>{tr("This week")}</Text>
            <View style={s.rowBetween}>
              {week.map((d, i) => (
                <View key={d.key} style={{ alignItems: 'center', gap: 6 }}>
                  <View style={[s.wDot,
                    d.n === 5 && { backgroundColor: C.gold, borderColor: C.gold },
                    d.n > 0 && d.n < 5 && { backgroundColor: C.sage, borderColor: C.sage },
                    i === 6 && { borderColor: C.night, borderWidth: 2 }]}>
                    <Text style={[s.wN, d.n === 5 && { color: '#fff' }]}>{d.n || ''}</Text>
                  </View>
                  <Text style={s.wL}>{d.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* prayers */}
          <View style={s.card}>
            <View style={s.rowBetween}>
              <Text style={s.title}>{tr("Salah")}</Text>
              <Text style={s.titleAr}>الصلاة</Text>
            </View>
            {PRAYERS.map(p => {
              const st = status[p.key];
              const meta = STATUS.find(x => x.key === st);
              const isOpen = open === p.key;
              const startAt = prevDay ? undefined : pt.today?.[p.key as Key];
              const locked = !!startAt && nowMs < startAt.getTime();
              return (
                <View key={p.key} style={s.pRow}>
                  <Pressable onPress={() => setOpen(isOpen ? null : p.key)} style={s.pHead}>
                    <View style={[s.dot, { backgroundColor: meta?.color ?? C.line }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.pEn}>{p.en}</Text>
                      <Text style={s.pSub}>{pt.today ? `${fmtTime(pt.today[p.key as Key])}  ·  ` : ''}{meta?.label ?? (locked ? 'Not yet' : 'Tap to log')}</Text>
                    </View>
                    <Text style={s.pAr}>{p.ar}</Text>
                    <Text style={s.chev}>{isOpen ? '▴' : '▾'}</Text>
                  </Pressable>
                  {isOpen && (
                    <View style={s.opts}>
                      {locked && <Text style={s.lockNote}>Opens at {fmtTime(startAt!)}. You can log it then.</Text>}
                      {STATUS.map(o => (
                        <Pressable key={o.key} onPress={() => choose(p.key, o.key)}
                          style={[s.opt, locked && { opacity: 0.4 }, st === o.key && { backgroundColor: o.color, borderColor: o.color }]}>
                          <Text style={s.optT}>{o.label}</Text>
                        </Pressable>
                      ))}
                      <Pressable onPress={() => choose(p.key, 'clear')} style={s.optClear}>
                        <Text style={s.clearT}>{tr("Clear")}</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* zikr */}
          <View style={s.card}>
            <View style={s.rowBetween}>
              <Text style={s.title}>{tr("Zikr")}</Text>
              <Text style={s.titleAr}>الذكر</Text>
            </View>
            {zikr.map(z => {
              if (z.name === 'Morning adhkar' || z.name === 'Evening adhkar') {
                return <AdhkarCard key={z.id} period={z.name === 'Morning adhkar' ? 'morning' : 'evening'} zikrId={z.id} onChange={load} />;
              }
              const done = z.count >= z.target;
              return (
                <View key={z.id} style={s.zCard}>
                  <View style={s.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.zName}>{z.name}</Text>
                      <Text style={s.zCount}>{z.count} / {z.target}{done ? '  ✓' : ''}</Text>
                    </View>
                    <Text style={s.zAr}>{z.arabic || ZIKR_AR[z.name] || ''}</Text>
                  </View>
                  <View style={s.bar}>
                    <View style={[s.fill, { width: `${Math.min(100, (z.count / z.target) * 100)}%` }, done && { backgroundColor: C.gold }]} />
                  </View>
                  <View style={s.zBtns}>
                    <Pressable onPress={() => resetZikr(z.id)} style={s.btnGhost}><Text style={s.btnGhostT}>↺</Text></Pressable>
                    <Pressable onPress={() => adjust(z.id, -1)} style={s.btnGhost}><Text style={s.btnGhostT}>−1</Text></Pressable>
                    <View style={{ flex: 1 }} />
                    <Pressable onPress={() => adjust(z.id, 10)} style={s.btnSoft}><Text style={s.btnSoftT}>+10</Text></Pressable>
                    <Pressable onPress={() => adjust(z.id, 1)} style={s.btnMain}><Text style={s.btnMainT}>+1</Text></Pressable>
                  </View>
                </View>
              );
            })}
          </View>

          {/* deeds + awareness */}
          <View style={s.rowBetween}>
            <View style={[s.card, { flex: 1, marginRight: 6 }]}>
              <Text style={s.title}>{mask('Good deeds', discreet)}</Text>
              <Text style={s.big}>{discreet ? '•' : counts.sawaab}</Text>
              <Pressable onPress={() => openSheet('sawaab')} style={s.addBtn}><Text style={s.addT}>+ Add</Text></Pressable>
            </View>
            <View style={[s.card, { flex: 1, marginLeft: 6 }]}>
              <Text style={s.title}>{mask('Awareness', discreet)}</Text>
              <Text style={s.big}>{discreet ? '•' : counts.gunah}</Text>
              <Pressable onPress={() => openSheet('gunah')} style={[s.addBtn, { backgroundColor: '#E9E5F2' }]}>
                <Text style={[s.addT, { color: '#4B4670' }]}>+ Note</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <GuidanceCard guide={guide?.g ?? null} message={guide?.msg} onClose={() => setGuide(null)} />
      {!!toast && !guide && <View style={s.toast}><Text style={s.toastT}>{toast}</Text></View>}

      {/* add sheet */}
      <Modal visible={!!sheet} transparent animationType="slide" onRequestClose={() => setSheet(null)}>
        <View style={[s.overlay, { paddingBottom: kb }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setSheet(null)} />
          <View style={[s.sheet, { paddingBottom: 20 + (kb ? 0 : bottom) }]}>
            <Text style={s.sheetTitle}>{sheet === 'sawaab' ? 'Log a good deed' : 'Note an awareness'}</Text>
            {sheet === 'gunah' && <Text style={s.sheetSub}>Private. Only you can see this.</Text>}
            <View style={s.chips}>
              {cats.map(c => (
                <Pressable key={c.id} onPress={() => setCat(c.id)}
                  style={[s.chip, cat === c.id && { backgroundColor: C.night, borderColor: C.night }]}>
                  <Text style={[s.chipT, cat === c.id && { color: '#fff' }]}>{c.name}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput value={note} onChangeText={setNote} placeholder={tr("Optional note")}
              placeholderTextColor={C.mute} style={s.input} multiline />
            {sheet === 'gunah' && (
              <View style={[s.rowBetween, { marginTop: 4 }]}>
                <Text style={s.pEn}>I made istighfar</Text>
                <Switch value={istighfar} onValueChange={setIstighfar}
                  trackColor={{ true: C.sage, false: C.line }} thumbColor={istighfar ? C.night : '#fff'} />
              </View>
            )}
            <Pressable onPress={save} style={s.saveBtn}><Text style={s.saveT}>{tr("Save")}</Text></Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------- styles ----------
const s = StyleSheet.create({
  header: { backgroundColor: C.night, paddingHorizontal: 20, paddingBottom: 26, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden', gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hi: { color: '#fff', fontSize: 24, fontWeight: '600' },
  date: { color: C.goldSoft, fontSize: 12, marginTop: 2 },
  pill: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  pillT: { color: '#fff', fontSize: 12 },
  bismillah: { color: C.gold, fontSize: 26, textAlign: 'center', writingDirection: 'rtl', marginVertical: 4 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringT: { position: 'absolute', color: '#fff', fontWeight: '700', fontSize: 16 },
  heroTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  heroSub: { color: C.goldSoft, fontSize: 12 },
  streak: { color: C.gold, fontSize: 13, fontWeight: '600', marginTop: 2 },

  body: { padding: 16, gap: 14 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  titleAr: { fontSize: 20, color: C.gold, writingDirection: 'rtl' },

  ayah: { backgroundColor: C.night2, borderRadius: 20, padding: 18, alignItems: 'center', gap: 6 },
  ayahAr: { color: C.goldSoft, fontSize: 24, textAlign: 'center', writingDirection: 'rtl', lineHeight: 40 },
  ayahEn: { color: '#fff', fontSize: 13, textAlign: 'center' },
  ayahRef: { color: C.gold, fontSize: 11 },

  wDot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  wN: { fontSize: 12, fontWeight: '700', color: C.ink },
  wL: { fontSize: 11, color: C.mute },

  pRow: { borderTopWidth: 1, borderTopColor: C.line },
  pHead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pEn: { fontSize: 15, color: C.ink, fontWeight: '600' },
  pSub: { fontSize: 11, color: C.mute },
  pAr: { fontSize: 22, color: C.night, writingDirection: 'rtl' },
  chev: { color: C.mute, fontSize: 14, width: 16, textAlign: 'center' },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  opt: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  ask: { backgroundColor: C.card, borderRadius: 22, padding: 18, borderWidth: 1, borderColor: C.gold, marginBottom: 12 },
  askQ: { fontSize: 18, fontWeight: '700', color: C.ink, textAlign: 'center' },
  askRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  askBtn: { flex: 1, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  askT: { fontSize: 17, fontWeight: '700' },
  lockNote: { width: '100%', fontSize: 12, color: C.mute, marginBottom: 2 },
  optT: { fontSize: 13, color: C.ink },
  optClear: { paddingHorizontal: 10, paddingVertical: 8 },
  clearT: { fontSize: 13, color: C.mute },

  zCard: { backgroundColor: '#FBF7EA', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: C.line },
  zName: { fontSize: 14, color: C.ink, fontWeight: '600' },
  zCount: { fontSize: 12, color: C.mute, marginTop: 2 },
  zAr: { fontSize: 22, color: C.night, writingDirection: 'rtl', textAlign: 'right', maxWidth: '55%' },
  bar: { height: 6, backgroundColor: C.line, borderRadius: 3 },
  fill: { height: 6, backgroundColor: C.sage, borderRadius: 3 },
  zBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnGhost: { paddingHorizontal: 12, height: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  btnGhostT: { color: C.mute, fontSize: 14, fontWeight: '600' },
  btnSoft: { paddingHorizontal: 16, height: 38, borderRadius: 19, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  btnSoftT: { color: C.night, fontWeight: '700' },
  btnMain: { paddingHorizontal: 26, height: 42, borderRadius: 21, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' },
  btnMainT: { color: C.gold, fontSize: 16, fontWeight: '700' },

  big: { fontSize: 34, fontWeight: '700', color: C.night },
  addBtn: { backgroundColor: C.goldSoft, borderRadius: 14, paddingVertical: 8, alignItems: 'center' },
  addT: { color: C.night, fontWeight: '700', fontSize: 13 },

  toast: { position: 'absolute', bottom: 28, left: 24, right: 24, backgroundColor: C.night, borderRadius: 16, padding: 14 },
  toastT: { color: C.goldSoft, textAlign: 'center', fontSize: 13 },

  overlay: { flex: 1, backgroundColor: 'rgba(14,59,56,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, gap: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.ink },
  sheetSub: { fontSize: 12, color: C.mute, marginTop: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  chipT: { fontSize: 13, color: C.ink },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, minHeight: 60, color: C.ink, textAlignVertical: 'top' },
  saveBtn: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  saveT: { color: C.gold, fontWeight: '700', fontSize: 15 },
});
