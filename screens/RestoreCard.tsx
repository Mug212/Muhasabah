import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Modal, TextInput } from 'react-native';
import { parseBackup, restoreBackup, Parsed } from '../lib/backup';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUI } from '../lib/ui';
import { C } from '../lib/theme';

export default function RestoreCard() {
  const kb = useKeyboardHeight();
  const bottom = useSafeAreaInsets().bottom;
  const bump = useUI(s => s.bump);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const reset = () => { setText(''); setParsed(null); setErr(''); setConfirm(false); setBusy(false); setDone(false); };
  const close = () => { setOpen(false); reset(); };

  const check = () => {
    const r = parseBackup(text);
    if (!r.ok) { setErr(r.error); setParsed(null); }
    else { setErr(''); setParsed(r); }
  };

  const doRestore = async () => {
    if (!parsed) return;
    if (!confirm) return setConfirm(true);
    setBusy(true);
    try {
      await restoreBackup(parsed.data);
      bump();
      setDone(true);
    } catch {
      setErr('Restore failed, so nothing was changed. Check that you copied the whole backup.');
      setConfirm(false);
    }
    setBusy(false);
  };

  const c = parsed?.counts ?? {};
  return (
    <View style={s.card}>
      <Text style={s.title}>Restore</Text>
      <Text style={s.hint}>Paste a backup you exported earlier. This replaces what is in the app now, so export a fresh backup first if unsure.</Text>
      <Pressable onPress={() => setOpen(true)} style={s.btn}><Text style={s.btnT}>Restore from backup</Text></Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={[s.overlay, { paddingBottom: kb }]}>
          <Pressable style={{ flex: 1 }} onPress={close} />
          <View style={[s.sheet, { paddingBottom: 20 + (kb ? 0 : bottom) }]}>
            <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
              <Text style={s.title}>Restore from backup</Text>

              {done ? (
                <>
                  <Text style={s.ok}>Restored. Close the app fully and open it again to load everything.</Text>
                  <Pressable onPress={close} style={s.btn}><Text style={s.btnT}>Done</Text></Pressable>
                </>
              ) : !parsed ? (
                <>
                  <Text style={s.hint}>Open the backup message you saved, copy all of it, then paste it here.</Text>
                  <TextInput value={text} onChangeText={setText} placeholder="Paste backup here"
                    placeholderTextColor={C.mute} style={s.input} multiline />
                  {!!err && <Text style={s.err}>{err}</Text>}
                  <Pressable onPress={check} disabled={!text.trim()} style={[s.btn, !text.trim() && { opacity: 0.4 }]}>
                    <Text style={s.btnT}>Check backup</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <View style={s.sum}>
                    <Text style={s.item}>This backup has:</Text>
                    <Text style={s.line}>{c.prayer_log ?? 0} prayer entries</Text>
                    <Text style={s.line}>{c.zikr_log ?? 0} days of zikr counts</Text>
                    <Text style={s.line}>{c.sawaab_log ?? 0} good deeds, {c.gunah_log ?? 0} awareness notes</Text>
                    <Text style={s.line}>{c.checkin ?? 0} reflections, {c.qada_log ?? 0} qada entries</Text>
                  </View>
                  <Text style={s.warn}>
                    {confirm ? 'Last check: this will delete the current data in the app and replace it.' : 'Restoring replaces the data currently in the app.'}
                  </Text>
                  {!!err && <Text style={s.err}>{err}</Text>}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable onPress={() => { setParsed(null); setConfirm(false); }} style={[s.btn, s.light, { flex: 1 }]}>
                      <Text style={[s.btnT, { color: C.night }]}>Back</Text>
                    </Pressable>
                    <Pressable onPress={doRestore} disabled={busy} style={[s.btn, { flex: 2 }]}>
                      <Text style={s.btnT}>{busy ? 'Restoring…' : confirm ? 'Yes, replace my data' : 'Restore'}</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, color: C.mute },
  btn: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  btnT: { color: C.gold, fontWeight: '700', fontSize: 14 },
  light: { backgroundColor: C.goldSoft },
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,56,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, maxHeight: '88%' },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, color: C.ink, fontSize: 13, minHeight: 120, maxHeight: 220, textAlignVertical: 'top' },
  sum: { backgroundColor: '#FBF7EA', borderRadius: 14, padding: 12, gap: 4, borderWidth: 1, borderColor: C.line },
  item: { fontSize: 14, fontWeight: '700', color: C.ink },
  line: { fontSize: 13, color: C.ink },
  warn: { fontSize: 13, color: '#8A5A00' },
  err: { fontSize: 13, color: '#8A5A00' },
  ok: { fontSize: 14, color: C.night },
});
