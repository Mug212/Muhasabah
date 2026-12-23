import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, Modal, TextInput } from 'react-native';
import { useUI } from '../lib/ui';
import { usePrivacy, mask } from '../lib/privacy';
import { useKeyboardHeight } from '../lib/useKeyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCheckIn, saveCheckIn, glance, RATINGS } from '../lib/checkin';
import { dateKey } from '../lib/dates';
import { C } from '../lib/theme';

export default function CheckIn() {
  const { checkInOpen, closeCheckIn, bump } = useUI();
  const { discreet } = usePrivacy();
  const kb = useKeyboardHeight();
  const bottom = useSafeAreaInsets().bottom;
  const [rating, setRating] = useState<number | null>(null);
  const [well, setWell] = useState('');
  const [improve, setImprove] = useState('');
  const [intention, setIntention] = useState('');
  const [g, setG] = useState<Awaited<ReturnType<typeof glance>> | null>(null);
  const [yest, setYest] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (!checkInOpen) return;
    (async () => {
      const t = dateKey();
      const ex = await getCheckIn(t);
      setRating(ex?.rating ?? null);
      setWell(ex?.well ?? ''); setImprove(ex?.improve ?? ''); setIntention(ex?.intention ?? '');
      setHint('');
      setG(await glance(t));
      const y = new Date(); y.setDate(y.getDate() - 1);
      setYest((await getCheckIn(dateKey(y)))?.intention ?? '');
    })();
  }, [checkInOpen]);

  const save = async () => {
    if (rating === null && !well.trim() && !improve.trim() && !intention.trim()) {
      return setHint('Write a line or pick how your day was.');
    }
    await saveCheckIn({ date: dateKey(), rating, well: well.trim(), improve: improve.trim(), intention: intention.trim() });
    bump();
    closeCheckIn();
  };

  const field = (value: string, set: (t: string) => void, ph: string) => (
    <TextInput value={value} onChangeText={set} placeholder={ph} placeholderTextColor={C.mute}
      style={s.input} multiline />
  );

  return (
    <Modal visible={checkInOpen} transparent animationType="slide" onRequestClose={closeCheckIn}>
      <View style={[s.overlay, { paddingBottom: kb }]}>
        <Pressable style={{ flex: 1 }} onPress={closeCheckIn} />
        <View style={[s.sheet, { paddingBottom: 20 + (kb ? 0 : bottom) }]}>
          <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 12 }} keyboardShouldPersistTaps="handled">
            <View style={s.head}>
              <View>
                <Text style={s.title}>Evening muhasabah</Text>
                <Text style={s.sub}>A quiet minute to look back</Text>
              </View>
              <Text style={s.ar}>المحاسبة</Text>
            </View>

            {g && (
              <View style={s.glance}>
                <Mini n={`${g.prayers}/5`} l="Prayers" />
                <Mini n={`${g.zikrDone}/${g.zikrTotal}`} l="Zikr" />
                <Mini n={discreet ? '•' : g.sawaab} l={mask('Good deeds', discreet)} />
                <Mini n={discreet ? '•' : g.gunah} l={mask('Awareness', discreet)} />
              </View>
            )}

            {!!yest && (
              <View style={s.yest}>
                <Text style={s.yl}>Yesterday you intended</Text>
                <Text style={s.yt}>{discreet ? '•••' : yest}</Text>
              </View>
            )}

            <Text style={s.q}>How was your day?</Text>
            <View style={s.chips}>
              {RATINGS.map((r, i) => (
                <Pressable key={r} onPress={() => setRating(rating === i ? null : i)}
                  style={[s.chip, rating === i && { backgroundColor: C.night, borderColor: C.night }]}>
                  <Text style={[s.chipT, rating === i && { color: C.gold }]}>{r}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={s.q}>What went well? (shukr)</Text>
            {field(well, setWell, 'Something to be grateful for')}
            <Text style={s.q}>What do I want to do better?</Text>
            {field(improve, setImprove, 'One small thing')}
            <Text style={s.q}>My intention for tomorrow</Text>
            {field(intention, setIntention, 'Keep it simple and doable')}

            <Text style={s.dua}>اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ</Text>
            {!!hint && <Text style={s.hint}>{hint}</Text>}
            <Pressable onPress={save} style={s.save}><Text style={s.saveT}>Save reflection</Text></Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Mini({ n, l }: { n: string | number; l: string }) {
  return (
    <View style={s.mini}>
      <Text style={s.miniN}>{n}</Text>
      <Text style={s.miniL}>{l}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(14,59,56,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, maxHeight: '92%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.mute, marginTop: 2 },
  ar: { fontSize: 24, color: C.gold, writingDirection: 'rtl' },
  glance: { flexDirection: 'row', gap: 8 },
  mini: { flex: 1, backgroundColor: '#FBF7EA', borderRadius: 14, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: C.line },
  miniN: { fontSize: 18, fontWeight: '700', color: C.night },
  miniL: { fontSize: 10, color: C.mute, marginTop: 2 },
  yest: { backgroundColor: C.goldSoft, borderRadius: 14, padding: 12, gap: 4 },
  yl: { fontSize: 11, color: C.night, fontWeight: '700' },
  yt: { fontSize: 14, color: C.ink },
  q: { fontSize: 14, fontWeight: '700', color: C.ink, marginBottom: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' },
  chipT: { fontSize: 13, color: C.ink },
  input: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 12, minHeight: 56, color: C.ink, fontSize: 15, textAlignVertical: 'top' },
  dua: { fontSize: 18, color: C.night, textAlign: 'center', writingDirection: 'rtl', lineHeight: 30, marginTop: 4 },
  hint: { color: '#8A5A00', fontSize: 13, textAlign: 'center' },
  save: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  saveT: { color: C.gold, fontWeight: '700', fontSize: 15 },
});
