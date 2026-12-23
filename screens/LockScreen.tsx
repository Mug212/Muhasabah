import { OWNER_LINE } from '../lib/about';
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { usePrivacy, checkPin, authenticate } from '../lib/privacy';
import { getSetting } from '../lib/settings';
import { C } from '../lib/theme';

export default function LockScreen() {
  const { unlock } = usePrivacy();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const tryBio = async () => {
    if ((await getSetting('biometric', '1')) === '1' && (await authenticate())) unlock();
  };
  useEffect(() => { tryBio(); }, []);

  const press = async (d: string) => {
    const n = (pin + d).slice(0, 4);
    setPin(n); setErr('');
    if (n.length === 4) {
      if (await checkPin(n)) unlock();
      else { setErr('That PIN is not right. Try again.'); setPin(''); }
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];
  return (
    <View style={s.root}>
      <Text style={s.bis}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
      <Text style={s.title}>Muhasabah</Text>
      <Text style={s.owner}>{OWNER_LINE}</Text>
      <View style={s.dots}>
        {[0, 1, 2, 3].map(i => <View key={i} style={[s.dot, pin.length > i && { backgroundColor: C.gold }]} />)}
      </View>
      <Text style={s.err}>{err}</Text>
      <View style={s.pad}>
        {keys.map(k => (
          <Pressable key={k} style={s.key}
            onPress={() => (k === 'del' ? setPin(pin.slice(0, -1)) : k === 'bio' ? tryBio() : press(k))}>
            <Text style={s.keyT}>{k === 'del' ? '⌫' : k === 'bio' ? '☝' : k}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.night, alignItems: 'center', justifyContent: 'center', gap: 14 },
  bis: { color: C.gold, fontSize: 26, writingDirection: 'rtl' },
  owner: { color: '#C9A227', fontSize: 10, opacity: 0.8, marginTop: 2 },
  title: { color: '#fff', fontSize: 22, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 14, marginTop: 10 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: C.gold },
  err: { color: C.goldSoft, fontSize: 13, height: 18 },
  pad: { width: 260, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  key: { width: 76, height: 64, borderRadius: 32, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  keyT: { color: '#fff', fontSize: 24 },
});
