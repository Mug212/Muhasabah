import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, StatusBar, Switch, TextInput, Modal, Share, Linking } from 'react-native';
import { getDb } from '../db';
import PrayerSettings from './PrayerSettings';
import CheckInSettings from './CheckInSettings';
import QuranSettings from './QuranSettings';
import { OWNER, OWNER_LINE } from '../lib/about';
import GuidanceSettings from './GuidanceSettings';
import RestoreCard from './RestoreCard';
import UpdateCard from './UpdateCard';
import { TABLES } from '../lib/backup';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { usePrivacy, hasPin, setPin, clearPin } from '../lib/privacy';
import { getSetting, setSetting } from '../lib/settings';
import { tr, LANG_LIST, useLang, changeLang } from '../lib/i18n';
import { C } from '../lib/theme';
import { installedVersion } from '../lib/appUpdate';

type Cat = { id: number; name: string };

export default function Settings() {
  const { discreet, toggleDiscreet } = usePrivacy();
  const lang = useLang(x => x.lang);
  const kb = useKeyboardHeight();
  const [lockOn, setLockOn] = useState(false);
  const [bio, setBio] = useState(true);
  const [pinModal, setPinModal] = useState(false);
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [err, setErr] = useState('');
  const [catType, setCatType] = useState<'sawaab' | 'gunah'>('sawaab');
  const [cats, setCats] = useState<Cat[]>([]);
  const [newCat, setNewCat] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      setLockOn(await hasPin());
      setBio((await getSetting('biometric', '1')) === '1');
    })();
  }, []);

  const loadCats = useCallback(async () => {
    const db = await getDb();
    setCats(await db.getAllAsync<Cat>('SELECT id,name FROM category WHERE type=? ORDER BY id', [catType]));
  }, [catType]);
  useEffect(() => { loadCats(); }, [loadCats]);

  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };

  const onLock = async (v: boolean) => {
    if (v) { setP1(''); setP2(''); setErr(''); setPinModal(true); }
    else { await clearPin(); setLockOn(false); say('App lock turned off.'); }
  };
  const savePin = async () => {
    if (!/^\d{4}$/.test(p1)) return setErr('Use exactly 4 digits.');
    if (p1 !== p2) return setErr('The two PINs do not match.');
    await setPin(p1);
    setLockOn(true); setPinModal(false); say('App lock is on.');
  };

  const addCat = async () => {
    const n = newCat.trim();
    if (!n) return;
    const db = await getDb();
    await db.runAsync('INSERT OR IGNORE INTO category (type,name) VALUES (?,?)', [catType, n]);
    setNewCat(''); loadCats();
  };
  const delCat = async (id: number) => {
    const db = await getDb();
    const r = await db.runAsync(
      `DELETE FROM category WHERE id=? AND id NOT IN (
         SELECT category_id FROM sawaab_log WHERE category_id IS NOT NULL
         UNION SELECT category_id FROM gunah_log WHERE category_id IS NOT NULL)`, [id]);
    if (r.changes === 0) say('Already used in entries, so it stays.');
    loadCats();
  };

  const backup = async () => {
    const db = await getDb();
    const out: Record<string, any[]> = {};
    for (const t of TABLES) {
      out[t] = await db.getAllAsync<any>(`SELECT * FROM ${t}`);
    }
    await Share.share({ title: 'Muhasabah backup', message: JSON.stringify({ app: 'muhasabah', version: 1, data: out }) });
  };

  const top = (StatusBar.currentHeight ?? 44) + 12;
  const trackC = { true: C.sage, false: C.line };

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <View style={[s.header, { paddingTop: top }]}>
        <Text style={s.h1}>{tr("Settings")}</Text>
        <Text style={s.sub}>{tr("Your data stays on this phone")}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <View style={s.card}>
          <Text style={s.title}>{tr("Privacy")}</Text>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Text style={s.item}>{tr("Discreet mode")}</Text><Text style={s.hint}>Hides awareness and good-deed labels</Text></View>
            <Switch value={discreet} onValueChange={toggleDiscreet} trackColor={trackC} thumbColor={discreet ? C.night : '#fff'} />
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Text style={s.item}>{tr("App lock (PIN)")}</Text><Text style={s.hint}>Locks after 30 seconds away</Text></View>
            <Switch value={lockOn} onValueChange={onLock} trackColor={trackC} thumbColor={lockOn ? C.night : '#fff'} />
          </View>
          {lockOn && (
            <View style={s.row}>
              <View style={{ flex: 1 }}><Text style={s.item}>{tr("Use fingerprint / face")}</Text></View>
              <Switch value={bio} onValueChange={v => { setBio(v); setSetting('biometric', v ? '1' : '0'); }}
                trackColor={trackC} thumbColor={bio ? C.night : '#fff'} />
            </View>
          )}
        </View>

        <View style={s.card}>
          <Text style={s.title}>{tr("Categories")}</Text>
          <View style={s.seg}>
            {([['sawaab', 'Good deeds'], ['gunah', 'Awareness']] as const).map(([k, l]) => (
              <Pressable key={k} onPress={() => setCatType(k)} style={[s.segBtn, catType === k && { backgroundColor: C.night }]}>
                <Text style={[s.segT, catType === k && { color: C.gold }]}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.chips}>
            {cats.map(c => (
              <View key={c.id} style={s.chip}>
                <Text style={s.chipT}>{c.name}</Text>
                <Pressable onPress={() => delCat(c.id)} hitSlop={8}><Text style={s.x}>×</Text></Pressable>
              </View>
            ))}
          </View>
          <View style={s.row}>
            <TextInput value={newCat} onChangeText={setNewCat} placeholder="New category"
              placeholderTextColor={C.mute} style={[s.input, { flex: 1 }]} onSubmitEditing={addCat} />
            <Pressable onPress={addCat} style={s.addBtn}><Text style={s.addT}>{tr("Add")}</Text></Pressable>
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.title}>{tr("Backup")}</Text>
          <Text style={s.hint}>Exports everything, including private entries. Save it somewhere only you can open.</Text>
          <Pressable onPress={backup} style={s.btn}><Text style={s.btnT}>{tr("Export backup")}</Text></Pressable>
        </View>

        <RestoreCard />

        <PrayerSettings />

        <CheckInSettings />
        <QuranSettings />
        <GuidanceSettings />

        <View style={s.langCard}>
          <Text style={s.langT}>{tr('Language')}</Text>
          <Text style={s.langH}>{tr('Choose app language')}</Text>
          <View style={s.langRow}>
            {LANG_LIST.map(l => (
              <Pressable key={l.code} onPress={() => changeLang(l.code)} style={[s.langChip, lang === l.code && s.langOn]}>
                <Text style={[s.langChipT, lang === l.code && { color: C.gold }]}>{l.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <UpdateCard />

        <View style={s.about}>
          <Text style={s.aboutT}>Muhasabah  ·  v{installedVersion()}</Text>
          <Text style={s.aboutS}>{OWNER_LINE}</Text>
          <Text style={[s.aboutS, { color: C.night }]} onPress={() => Linking.openURL(`mailto:${OWNER.email}`)}>{OWNER.email}</Text>
          <Text style={[s.aboutS, { color: C.night, textDecorationLine: 'underline' }]} onPress={() => Linking.openURL(OWNER.portfolio)}>Portfolio  ·  mug212.github.io/Portfolio</Text>
        </View>
      </ScrollView>

      {!!msg && <View style={s.toast}><Text style={s.toastT}>{msg}</Text></View>}

      <Modal visible={pinModal} transparent animationType="fade" onRequestClose={() => setPinModal(false)}>
        <View style={[s.overlay, { paddingBottom: kb }]}>
          <View style={s.modal}>
            <Text style={s.title}>Set a 4-digit PIN</Text>
            <TextInput value={p1} onChangeText={setP1} placeholder="PIN" placeholderTextColor={C.mute}
              keyboardType="number-pad" secureTextEntry maxLength={4} style={s.input} />
            <TextInput value={p2} onChangeText={setP2} placeholder="Confirm PIN" placeholderTextColor={C.mute}
              keyboardType="number-pad" secureTextEntry maxLength={4} style={s.input} />
            {!!err && <Text style={s.err}>{err}</Text>}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => setPinModal(false)} style={[s.btn, { backgroundColor: C.goldSoft, flex: 1 }]}>
                <Text style={[s.btnT, { color: C.night }]}>{tr("Cancel")}</Text>
              </Pressable>
              <Pressable onPress={savePin} style={[s.btn, { flex: 1 }]}><Text style={s.btnT}>{tr("Save")}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  langCard: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 8, borderWidth: 1, borderColor: C.line },
  langT: { fontSize: 16, fontWeight: '700', color: C.ink },
  langH: { fontSize: 12, color: C.mute },
  langRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  langChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 16, backgroundColor: C.goldSoft },
  langOn: { backgroundColor: C.night },
  langChipT: { color: C.night, fontSize: 14, fontWeight: '600' },
  header: { backgroundColor: C.night, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700' },
  sub: { color: C.goldSoft, fontSize: 12, marginTop: 2 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { fontSize: 14, color: C.ink, fontWeight: '600' },
  hint: { fontSize: 12, color: C.mute },
  seg: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 16, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 13, alignItems: 'center' },
  segT: { fontSize: 13, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line },
  chipT: { fontSize: 13, color: C.ink },
  x: { fontSize: 16, color: C.mute },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, color: C.ink, fontSize: 15 },
  addBtn: { backgroundColor: C.goldSoft, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14 },
  addT: { color: C.night, fontWeight: '700' },
  btn: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  btnT: { color: C.gold, fontWeight: '700', fontSize: 14 },
  about: { alignItems: 'center', gap: 2, paddingVertical: 8 },
  aboutT: { color: C.mute, fontSize: 12, fontWeight: '600' },
  aboutS: { color: C.mute, fontSize: 11 },
  foot: { textAlign: 'center', color: C.mute, fontSize: 12, marginTop: 6 },
  toast: { position: 'absolute', bottom: 20, left: 24, right: 24, backgroundColor: C.night, borderRadius: 16, padding: 14 },
  toastT: { color: C.goldSoft, textAlign: 'center', fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,56,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: { width: '100%', backgroundColor: C.card, borderRadius: 22, padding: 20, gap: 12 },
  err: { color: '#8A5A00', fontSize: 13 },
});
