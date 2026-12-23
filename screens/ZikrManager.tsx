import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, ScrollView, StyleSheet, Modal, TextInput,
  StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { getDb } from '../db';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../lib/theme';
import { tr } from '../lib/i18n';
import { arabicize } from '../lib/arabicize';

type Item = { id: number; name: string; arabic: string | null; kind: string; target: number; archived: number };

const KINDS = ['tasbeeh', 'morning', 'evening', 'istighfar', 'durood', 'custom'];

const PRESETS = [
  { name: 'La ilaha illallah', arabic: 'لَا إِلٰهَ إِلَّا اللّٰه', target: 100 },
  { name: 'SubhanAllahi wa bihamdihi', arabic: 'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ', target: 100 },
  { name: 'SubhanAllahil Azim', arabic: 'سُبْحَانَ اللّٰهِ الْعَظِيم', target: 100 },
  { name: 'La hawla wa la quwwata', arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰه', target: 100 },
  { name: 'Hasbunallahu', arabic: 'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ', target: 33 },
];

export default function ZikrManager() {
  const kb = useKeyboardHeight();
  const bottom = useSafeAreaInsets().bottom;
  const [items, setItems] = useState<Item[]>([]);
  const [edit, setEdit] = useState<Item | 'new' | null>(null);
  const [name, setName] = useState('');
  const [arabic, setArabic] = useState('');
  const [target, setTarget] = useState('33');
  const [kind, setKind] = useState('custom');
  const [err, setErr] = useState('');
  const [arEdited, setArEdited] = useState(false);   // once you type Arabic yourself, it is left alone

  const load = useCallback(async () => {
    const db = await getDb();
    setItems(await db.getAllAsync<Item>(
      'SELECT id,name,arabic,kind,target,archived FROM zikr_item ORDER BY archived, id'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const openEdit = (it: Item | 'new') => {
    setErr('');
    if (it === 'new') { setName(''); setArabic(''); setTarget('33'); setKind('custom'); setArEdited(false); }
    else { setName(it.name); setArabic(it.arabic ?? ''); setTarget(String(it.target)); setKind(it.kind); setArEdited(!!it.arabic); }
    setEdit(it);
  };

  const save = async () => {
    const t = parseInt(target, 10);
    if (!name.trim()) return setErr('Give it a name.');
    if (!t || t < 1) return setErr('Target must be 1 or more.');
    const db = await getDb();
    if (edit === 'new') {
      await db.runAsync('INSERT INTO zikr_item (name,kind,target,arabic) VALUES (?,?,?,?)',
        [name.trim(), kind, t, arabic.trim() || null]);
    } else if (edit) {
      await db.runAsync('UPDATE zikr_item SET name=?,kind=?,target=?,arabic=? WHERE id=?',
        [name.trim(), kind, t, arabic.trim() || null, edit.id]);
    }
    setEdit(null);
    load();
  };

  const toggleArchive = async (it: Item) => {
    const db = await getDb();
    await db.runAsync('UPDATE zikr_item SET archived=? WHERE id=?', [it.archived ? 0 : 1, it.id]);
    load();
  };

  const active = items.filter(i => !i.archived);
  const archived = items.filter(i => i.archived);
  const top = (StatusBar.currentHeight ?? 44) + 12;

  const Row = ({ it }: { it: Item }) => (
    <View style={[s.row, it.archived ? { opacity: 0.6 } : null]}>
      <Pressable style={{ flex: 1 }} onPress={() => openEdit(it)}>
        <Text style={s.name}>{it.name}</Text>
        <Text style={s.meta}>Target {it.target}  ·  {it.kind}</Text>
        {!!it.arabic && <Text style={s.ar}>{it.arabic}</Text>}
      </Pressable>
      <Pressable onPress={() => toggleArchive(it)} style={s.arch}>
        <Text style={s.archT}>{it.archived ? 'Restore' : 'Archive'}</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.h1}>{tr("My Zikr")}</Text>
          <Text style={s.sub}>Choose what you want to count each day</Text>
        </View>
        <Pressable onPress={() => openEdit('new')} style={s.newBtn}><Text style={s.newT}>+ New</Text></Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
        {active.map(it => <Row key={it.id} it={it} />)}
        {active.length === 0 && <Text style={s.empty}>No active zikr. Tap + New to add one.</Text>}
        {archived.length > 0 && <Text style={s.section}>{tr("Archived")}</Text>}
        {archived.map(it => <Row key={it.id} it={it} />)}
      </ScrollView>

      <Modal visible={!!edit} transparent animationType="slide" onRequestClose={() => setEdit(null)}>
        <View style={[s.overlay, { paddingBottom: kb }]}>
          <Pressable style={{ flex: 1 }} onPress={() => setEdit(null)} />
          <ScrollView style={[s.sheet, { paddingBottom: 20 + (kb ? 0 : bottom) }]} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            <Text style={s.sheetTitle}>{edit === 'new' ? 'New zikr' : 'Edit zikr'}</Text>

            {edit === 'new' && (
              <>
                <Text style={s.label}>{tr("Quick picks")}</Text>
                <View style={s.chips}>
                  {PRESETS.map(p => (
                    <Pressable key={p.name} style={s.chip}
                      onPress={() => { setName(p.name); setArabic(p.arabic); setArEdited(true); setTarget(String(p.target)); }}>
                      <Text style={s.chipT}>{p.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            <Text style={s.label}>{tr("Name")}</Text>
            <TextInput value={name} onChangeText={t => { setName(t); if (!arEdited) setArabic(arabicize(t)); }} placeholder="e.g. La ilaha illallah"
              placeholderTextColor={C.mute} style={s.input} />

            <Text style={s.label}>Arabic (fills in by itself from the name)</Text>
            <TextInput value={arabic} onChangeText={t => { setArabic(t); setArEdited(true); }} placeholder="اكتب هنا"
              placeholderTextColor={C.mute} style={[s.input, s.arInput]} multiline />

            <Text style={s.hint}>
              Known zikr come out fully written. Other words are a best guess from the letters, so please check them.
              {arEdited && name.trim() ? '  ' : ''}
              {arEdited && name.trim() ? <Text style={s.redo} onPress={() => { setArabic(arabicize(name)); setArEdited(false); }}>Fill again from the name</Text> : null}
            </Text>

            <Text style={s.label}>{tr("Daily target")}</Text>
            <TextInput value={target} onChangeText={setTarget} keyboardType="number-pad"
              style={s.input} />

            <Text style={s.label}>Type</Text>
            <View style={s.chips}>
              {KINDS.map(k => (
                <Pressable key={k} onPress={() => setKind(k)}
                  style={[s.chip, kind === k && { backgroundColor: C.night, borderColor: C.night }]}>
                  <Text style={[s.chipT, kind === k && { color: '#fff' }]}>{k}</Text>
                </Pressable>
              ))}
            </View>

            {!!err && <Text style={s.err}>{err}</Text>}
            <Pressable onPress={save} style={s.save}><Text style={s.saveT}>{tr("Save")}</Text></Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.night, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, flexDirection: 'row', alignItems: 'flex-end' },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700' },
  sub: { color: C.goldSoft, fontSize: 12, marginTop: 2 },
  newBtn: { backgroundColor: C.gold, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 18 },
  newT: { color: C.night, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 10, borderWidth: 1, borderColor: C.line },
  name: { fontSize: 15, fontWeight: '600', color: C.ink },
  meta: { fontSize: 12, color: C.mute, marginTop: 2 },
  ar: { fontSize: 20, color: C.night, writingDirection: 'rtl', textAlign: 'left', marginTop: 6 },
  arch: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: C.goldSoft },
  archT: { fontSize: 12, fontWeight: '700', color: C.night },
  section: { marginTop: 10, fontSize: 13, fontWeight: '700', color: C.mute },
  empty: { textAlign: 'center', color: C.mute, marginTop: 30 },

  overlay: { flex: 1, backgroundColor: 'rgba(14,59,56,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, maxHeight: '88%' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.ink },
  label: { fontSize: 12, color: C.mute, fontWeight: '600', marginBottom: -6 },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, color: C.ink, fontSize: 15 },
  arInput: { fontSize: 22, writingDirection: 'rtl', textAlign: 'right', minHeight: 64 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  chipT: { fontSize: 12, color: C.ink },
  hint: { fontSize: 11, color: C.mute, lineHeight: 16, marginTop: -4 },
  redo: { color: C.night, fontWeight: '700', textDecorationLine: 'underline' },
  err: { color: '#8A5A00', fontSize: 13 },
  save: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 4, marginBottom: 10 },
  saveT: { color: C.gold, fontWeight: '700', fontSize: 15 },
});
