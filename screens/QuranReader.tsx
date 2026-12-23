import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, FlatList, TextInput, StyleSheet, Vibration } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Font from 'expo-font';
import { SURAHS, LANGS, Lang, Script, loadArabic, loadTranslation } from '../data/quran';
import { getSetting, setSetting } from '../lib/settings';
import { Pos, getPos, savePos, nextPos, prevPos, markAyah, readTime, todayAyahs } from '../lib/quranReader';
import { C } from '../lib/theme';
import { Ionicons } from '@expo/vector-icons';

const fmt = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export default function QuranReader({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { top, bottom } = useSafeAreaInsets();
  const [pos, setPos] = useState<Pos | null>(null);
  const [ar, setAr] = useState<string[]>([]);
  const [tr, setTr] = useState<Partial<Record<Lang, string[]>>>({});
  const [script, setScript] = useState<Script>('uthmani');
  const [langs, setLangs] = useState<Lang[]>(['en', 'ur']);
  const [opts, setOpts] = useState(false);
  const [fontsOk, setFontsOk] = useState(false);
  const [readAt, setReadAt] = useState<number | null>(null);
  const [today, setToday] = useState(0);
  const [list, setList] = useState(false);
  const [jump, setJump] = useState('');
  const scroll = useRef<ScrollView>(null);

  useEffect(() => {
    if (!visible) return;
    getPos().then(setPos); todayAyahs().then(setToday);
    (async () => {
      setScript(((await getSetting('q_script', 'uthmani')) as Script));
      try { setLangs(JSON.parse(await getSetting('q_langs', '["en","ur"]'))); } catch {}
    })();
    // Indo-Pak script and Urdu look right only with their own fonts
    Font.loadAsync({
      Scheherazade: require('../assets/fonts/ScheherazadeNew-Regular.ttf'),
      NastaliqUrdu: require('../assets/fonts/NotoNastaliqUrdu-Regular.ttf'),
    }).then(() => setFontsOk(true)).catch(() => setFontsOk(false));
  }, [visible]);

  const pickScript = (v: Script) => { setScript(v); setSetting('q_script', v); };
  const toggleLang = (l: Lang) => {
    const next = langs.includes(l) ? langs.filter(x => x !== l) : [...langs, l];
    setLangs(next); setSetting('q_langs', JSON.stringify(next));
  };

  useEffect(() => {
    if (!pos) return;
    const clean = (t: string) => t.replace(/[\u08E2\u200F]/g, '');
    setAr(loadArabic(pos.s, script).map(clean));
    const t: Partial<Record<Lang, string[]>> = {};
    for (const l of langs) t[l] = loadTranslation(pos.s, l);
    setTr(t);
  }, [pos?.s, script, langs.join(',')]);

  useEffect(() => {
    if (!pos) return;
    readTime(pos).then(setReadAt);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pos?.s, pos?.a]);

  if (!pos) return <Modal visible={visible} transparent><View /></Modal>;
  const sur = SURAHS[pos.s - 1];
  const indo = script === 'indopak' && fontsOk;

  const go = (p: Pos) => { setPos(p); savePos(p); };
  const readNext = async () => {
    await markAyah(pos);
    Vibration.vibrate(10);
    setToday(await todayAyahs());
    go(nextPos(pos));
  };
  const doJump = () => {
    const n = parseInt(jump, 10);
    if (n >= 1 && n <= sur.count) go({ s: pos.s, a: n });
    setJump('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[s.wrap, { paddingTop: top + 8, paddingBottom: bottom + 12 }]}>
        <View style={s.head}>
          <Pressable onPress={onClose} hitSlop={12}><Text style={s.headBtn}>Close</Text></Pressable>
          <Text style={s.today}>Today: {today} ayah{today === 1 ? '' : 's'}</Text>
          <Pressable onPress={() => setList(l => !l)} hitSlop={12}><Text style={s.headBtn}>{list ? 'Reader' : 'Surahs'}</Text></Pressable>
        </View>

        {list ? (
          <FlatList
            data={SURAHS}
            keyExtractor={x => String(x.n)}
            initialScrollIndex={Math.max(0, pos.s - 3)}
            getItemLayout={(_, i) => ({ length: 64, offset: 64 * i, index: i })}
            renderItem={({ item }) => (
              <Pressable onPress={() => { go({ s: item.n, a: 1 }); setList(false); }} style={[s.row, item.n === pos.s && { backgroundColor: C.goldSoft }]}>
                <Text style={s.num}>{item.n}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowT}>{item.tr}</Text>
                  <Text style={s.rowS}>{item.en}  ·  {item.count} ayahs</Text>
                </View>
                <Text style={s.rowAr}>{item.ar}</Text>
              </Pressable>
            )}
          />
        ) : (
          <>
            <View style={s.sTitle}>
              <View style={{ flex: 1 }}>
                <Text style={s.sName}>{sur.tr}</Text>
                <Text style={s.sSub}>{sur.en}  ·  Ayah {pos.a} of {sur.count}</Text>
              </View>
              <Text style={s.sAr}>{sur.ar}</Text>
            </View>
            <View style={s.jumpRow}>
              <TextInput value={jump} onChangeText={setJump} keyboardType="number-pad" placeholder="Go to ayah" placeholderTextColor={C.mute}
                style={s.jumpIn} onSubmitEditing={doJump} returnKeyType="go" />
              <Pressable onPress={doJump} style={s.jumpBtn}><Text style={s.jumpT}>Go</Text></Pressable>
            </View>

            <View style={s.optCard}>
              <Pressable onPress={() => setOpts(o => !o)} style={s.optTop}>
                <View style={s.optIcon}><Ionicons name="options" size={20} color={C.gold} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.optTitle}>Reading options</Text>
                  <Text style={s.optSub} numberOfLines={1}>
                    {script === 'indopak' ? 'Indo-Pak' : 'Uthmani'}  ·  {langs.length ? LANGS.filter(l => langs.includes(l.key)).map(l => l.label.split('  ').pop()).join(', ') : 'No translation'}
                  </Text>
                </View>
                <Ionicons name={opts ? 'chevron-up' : 'chevron-down'} size={20} color={C.night} />
              </Pressable>
              {opts && (
                <View style={s.optBody}>
                  <Text style={s.optL}>SCRIPT</Text>
                  <View style={s.seg}>
                    {([['uthmani', 'Uthmani', 'Madani style'], ['indopak', 'Indo-Pak', 'South Asian style']] as [Script, string, string][]).map(([k, l, d]) => (
                      <Pressable key={k} onPress={() => pickScript(k)} style={[s.segItem, script === k && s.segOn]}>
                        <Text style={[s.segT, script === k && { color: C.gold }]}>{l}</Text>
                        <Text style={[s.segD, script === k && { color: C.sage }]}>{d}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={[s.optL, { marginTop: 14 }]}>MEANING  ·  choose any</Text>
                  <View style={s.chips}>
                    {LANGS.map(l => {
                      const on = langs.includes(l.key);
                      return (
                        <Pressable key={l.key} onPress={() => toggleLang(l.key)} style={[s.chip, on && s.chipOn]}>
                          <Text style={[s.chipT, on && { color: '#fff' }]}>{on ? '✓  ' : ''}{l.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 14 }}>
              <Text style={[s.ar, indo && { fontFamily: 'Scheherazade', fontSize: 36, lineHeight: 74 }]}>{ar[pos.a - 1]}</Text>
              {LANGS.filter(l => langs.includes(l.key)).map(l => (
                <View key={l.key} style={s.trBox}>
                  <Text style={s.trLang}>{l.label}</Text>
                  <Text style={[s.en, l.rtl && { textAlign: 'right', writingDirection: 'rtl', fontSize: 22, lineHeight: 44 },
                    l.key === 'ur' && fontsOk && { fontFamily: 'NastaliqUrdu' }]}>{tr[l.key]?.[pos.a - 1]}</Text>
                </View>
              ))}
              {langs.length === 0 && <Text style={s.hint}>No translation selected. Open Options to choose languages.</Text>}
              {readAt && <Text style={s.done}>Read today at {fmt(readAt)} ✓</Text>}
              <Text style={s.credit}>
                Arabic: Noble Qur'an Encyclopedia (Uthmani) and Quran.com (Indo-Pak). {LANGS.filter(l => langs.includes(l.key)).map(l => `${l.label.split('  ').pop()}: ${l.by}`).join('. ')}.
              </Text>
            </ScrollView>

            <View style={s.bar}>
              <Pressable onPress={() => go(prevPos(pos))} style={s.prev}><Text style={s.prevT}>‹  Previous</Text></Pressable>
              <Pressable onPress={readNext} style={s.next}><Text style={s.nextT}>Read & Next  ›</Text></Pressable>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.cream, paddingHorizontal: 18 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10 },
  headBtn: { color: C.night, fontSize: 15, fontWeight: '600' },
  today: { color: C.mute, fontSize: 12 },
  sTitle: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.night, borderRadius: 18, padding: 16 },
  sName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  sSub: { color: C.sage, fontSize: 12, marginTop: 2 },
  sAr: { color: C.gold, fontSize: 28 },
  jumpRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  jumpIn: { flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 8, color: C.ink },
  jumpBtn: { backgroundColor: C.goldSoft, borderRadius: 14, paddingHorizontal: 20, justifyContent: 'center' },
  jumpT: { color: C.night, fontWeight: '700' },
  ar: { fontSize: 30, lineHeight: 62, color: C.night, textAlign: 'right', writingDirection: 'rtl' },
  en: { fontSize: 16, lineHeight: 24, color: C.ink, marginTop: 14 },
  done: { color: C.night2, fontSize: 13, marginTop: 14, fontWeight: '600' },
  trBox: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  trLang: { fontSize: 11, color: C.gold, fontWeight: '700', marginBottom: 4 },
  hint: { color: C.mute, fontSize: 12, marginTop: 14 },
  optCard: { marginTop: 12, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  optTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  optIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' },
  optTitle: { fontSize: 15, fontWeight: '700', color: C.ink },
  optSub: { fontSize: 12, color: C.mute, marginTop: 1 },
  optBody: { paddingHorizontal: 14, paddingBottom: 14, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  seg: { flexDirection: 'row', gap: 10, marginTop: 8 },
  segItem: { flex: 1, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.cream, paddingVertical: 12, alignItems: 'center' },
  segOn: { backgroundColor: C.night, borderColor: C.night },
  segT: { fontSize: 15, fontWeight: '700', color: C.ink },
  segD: { fontSize: 11, color: C.mute, marginTop: 2 },
  optL: { color: C.mute, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  chipsGap: {},
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.cream },
  chipOn: { backgroundColor: C.night, borderColor: C.night },
  chipT: { fontSize: 13, color: C.ink },
  credit: { color: C.mute, fontSize: 10, marginTop: 22 },
  bar: { flexDirection: 'row', gap: 12, paddingTop: 10 },
  prev: { flex: 1, height: 56, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  prevT: { color: C.ink, fontSize: 16, fontWeight: '600' },
  next: { flex: 1.5, height: 56, borderRadius: 18, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center' },
  nextT: { color: C.gold, fontSize: 16, fontWeight: '700' },
  row: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, borderRadius: 12 },
  num: { width: 30, color: C.mute, fontSize: 13, textAlign: 'center' },
  rowT: { color: C.ink, fontSize: 15, fontWeight: '600' },
  rowS: { color: C.mute, fontSize: 11 },
  rowAr: { color: C.night, fontSize: 20 },
});
