import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking } from 'react-native';
import * as Updates from 'expo-updates';
import { runUpdateCheck, useUpdateStore, installedVersion, BUILDS_URL } from '../lib/appUpdate';
import { useT } from '../lib/i18n';
import { C } from '../lib/theme';

export default function UpdateCard() {
  const t = useT();
  const { isUpdatePending } = Updates.useUpdates();
  const build = useUpdateStore(s => s.build);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const check = async () => {
    setBusy(true); setMsg('');
    const r = await runUpdateCheck().catch(() => null);
    if (!r) setMsg(t('Could not check. Make sure you are online and try again.'));
    else if (r.build) setMsg(t('New version {v} is available', { v: r.build.version }));
    else if (r.ota === 'ready') setMsg(t('Update downloaded. Tap Restart to apply it.'));
    else if (r.offline) setMsg(t('Could not check. Make sure you are online and try again.'));
    else setMsg(t('You are on the latest version.'));
    setBusy(false);
  };

  return (
    <View style={s.card}>
      <Text style={s.title}>{t('App updates')}</Text>
      <Text style={s.hint}>{t('Installed version')}: {installedVersion()}{Updates.channel ? `  ·  ${Updates.channel}` : ''}</Text>

      {!!build && (
        <View style={s.news}>
          <Text style={s.newsT}>{t('New version {v} is available', { v: build.version })}{build.date ? `  ·  ${build.date}` : ''}</Text>
          {!!build.notes && <Text style={s.hint}>{build.notes}</Text>}
          <Pressable onPress={() => Linking.openURL(build.url)} style={s.btn}><Text style={s.btnT}>{t('Download')}</Text></Pressable>
        </View>
      )}

      {isUpdatePending ? (
        <Pressable onPress={() => Updates.reloadAsync()} style={s.btn}><Text style={s.btnT}>{t('Restart to update')}</Text></Pressable>
      ) : (
        <Pressable onPress={check} disabled={busy} style={[s.btn, busy && { opacity: 0.6 }]}>
          <Text style={s.btnT}>{busy ? t('Checking…') : t('Check for updates')}</Text>
        </Pressable>
      )}
      {!!msg && <Text style={s.msg}>{msg}</Text>}

      <Pressable onPress={() => Linking.openURL(BUILDS_URL)} style={[s.btn, s.light]}>
        <Text style={[s.btnT, { color: C.night }]}>{t('All app builds')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: C.line },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  hint: { fontSize: 12, color: C.mute },
  news: { backgroundColor: C.goldSoft, borderRadius: 16, padding: 12, gap: 8 },
  newsT: { fontSize: 14, fontWeight: '700', color: C.night },
  btn: { backgroundColor: C.night, borderRadius: 16, paddingVertical: 13, alignItems: 'center' },
  btnT: { color: C.gold, fontWeight: '700', fontSize: 14 },
  light: { backgroundColor: C.goldSoft },
  msg: { fontSize: 13, color: C.night, textAlign: 'center' },
});
