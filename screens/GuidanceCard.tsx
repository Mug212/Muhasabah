import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Guide } from '../lib/guidance';
import { C } from '../lib/theme';

// Small popup after logging. The arrow opens the full ayah and hadith.
export default function GuidanceCard({ guide, message, onClose }: { guide: Guide | null; message?: string; onClose: () => void }) {
  const [full, setFull] = useState(false);
  const { bottom } = useSafeAreaInsets();

  useEffect(() => {
    if (!guide || full) return;
    const t = setTimeout(onClose, 9000);
    return () => clearTimeout(t);
  }, [guide, full]);

  if (!guide) return null;
  const short = guide.ayah.en.length > 90 ? guide.ayah.en.slice(0, 90).trim() + '…' : guide.ayah.en;

  return (
    <>
      <View style={[s.pop, { bottom: 20 + bottom }]}>
        <Pressable style={{ flex: 1 }} onPress={() => setFull(true)}>
          {!!message && <Text style={s.msg}>{message}</Text>}
          <Text style={s.tag}>{guide.tag}</Text>
          <Text style={s.short} numberOfLines={3}>{short}</Text>
          <Text style={s.ref}>{guide.ayah.ref}</Text>
        </Pressable>
        <Pressable onPress={() => setFull(true)} hitSlop={10} style={s.arrow}><Text style={s.arrowT}>›</Text></Pressable>
        <Pressable onPress={onClose} hitSlop={10} style={s.x}><Text style={s.xT}>✕</Text></Pressable>
      </View>

      <Modal visible={full} animationType="slide" transparent onRequestClose={() => { setFull(false); onClose(); }}>
        <View style={s.back}>
          <View style={[s.sheet, { paddingBottom: 20 + bottom }]}>
            <View style={s.head}>
              <Text style={s.title}>{guide.tag}</Text>
              <Pressable onPress={() => { setFull(false); onClose(); }} hitSlop={10}><Text style={s.close}>Close</Text></Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={s.label}>Ayah</Text>
              <Text style={s.ar}>{guide.ayah.ar}</Text>
              <Text style={s.en}>{guide.ayah.en}</Text>
              <Text style={s.ref2}>{guide.ayah.ref}</Text>

              <Text style={[s.label, { marginTop: 18 }]}>Hadith</Text>
              <Text style={s.en}>{guide.hadith.en}</Text>
              <Text style={s.ref2}>{guide.hadith.src}</Text>

              <Text style={s.reflect}>{guide.reflect}</Text>
              <Text style={s.note}>
                Translations are short summaries of the meaning. Please check them against Qur'an.com or Sunnah.com, or ask a scholar.
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  pop: {
    position: 'absolute', left: 16, right: 16, backgroundColor: C.night, borderRadius: 18, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10, elevation: 6,
  },
  msg: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 8, paddingRight: 18 },
  tag: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 2 },
  short: { color: C.goldSoft, fontSize: 13, lineHeight: 18 },
  ref: { color: C.sage, fontSize: 11, marginTop: 4 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  arrowT: { color: C.night, fontSize: 24, marginTop: -3, fontWeight: '700' },
  x: { position: 'absolute', top: 6, right: 10 },
  xT: { color: C.sage, fontSize: 11 },
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700', color: C.night },
  close: { color: C.mute, fontSize: 14 },
  label: { fontSize: 11, fontWeight: '700', color: C.gold, letterSpacing: 1, marginBottom: 6, textTransform: 'uppercase' },
  ar: { fontSize: 22, lineHeight: 40, color: C.night, textAlign: 'right', writingDirection: 'rtl', marginBottom: 8 },
  en: { fontSize: 15, lineHeight: 22, color: C.ink },
  ref2: { fontSize: 12, color: C.mute, marginTop: 6 },
  reflect: { fontSize: 14, lineHeight: 21, color: C.night2 ?? C.night, marginTop: 20, fontStyle: 'italic' },
  note: { fontSize: 11, color: C.mute, marginTop: 16, lineHeight: 16 },
});
