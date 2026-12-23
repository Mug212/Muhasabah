import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, AppState, Linking } from 'react-native';
import * as Updates from 'expo-updates';
import { runUpdateCheck, useUpdateStore } from '../lib/appUpdate';
import { useT } from '../lib/i18n';
import { C } from '../lib/theme';

// Slim bar above the tabs. Checks when the app opens or comes back to the front.
export default function UpdateBanner() {
  const t = useT();
  const { isUpdatePending } = Updates.useUpdates();
  const build = useUpdateStore(s => s.build);
  const last = useRef(0);

  useEffect(() => {
    const run = async () => {
      if (Date.now() - last.current < 15 * 60 * 1000) return; // at most every 15 minutes
      last.current = Date.now();
      await runUpdateCheck().catch(() => {});
    };
    run();
    const sub = AppState.addEventListener('change', st => { if (st === 'active') run(); });
    return () => sub.remove();
  }, []);

  if (build) {
    return (
      <View style={s.bar}>
        <Text style={s.t}>{t('New version {v} is available', { v: build.version })}</Text>
        <Pressable onPress={() => Linking.openURL(build.url)} style={s.btn}><Text style={s.btnT}>{t('Download')}</Text></Pressable>
      </View>
    );
  }
  if (!isUpdatePending) return null;
  return (
    <View style={s.bar}>
      <Text style={s.t}>{t('A new version is ready')}</Text>
      <Pressable onPress={() => Updates.reloadAsync()} style={s.btn}><Text style={s.btnT}>{t('Restart')}</Text></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.night2, marginHorizontal: 12, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16 },
  t: { color: '#fff', fontSize: 13, flex: 1, paddingRight: 8 },
  btn: { backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
  btnT: { color: C.night, fontWeight: '700', fontSize: 13 },
});
