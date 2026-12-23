import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { create } from 'zustand';

// Page where your EAS builds (APK files) are listed.
export const BUILDS_URL = 'https://expo.dev/accounts/mug212/projects/muhasabah/builds';
// A tiny file you edit whenever you publish a new APK. See release/README.txt.
export const MANIFEST_URL = 'https://raw.githubusercontent.com/Mug212/muhasabah-releases/main/latest.json';

export type NewBuild = { version: string; url: string; notes: string; date: string };

export const installedVersion = () => String(Constants.expoConfig?.version ?? '0.0.0');

function newer(a: string, b: string) {
  const x = a.split('.').map(n => parseInt(n, 10) || 0), y = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 4; i++) { if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); }
  return false;
}

export const useUpdateStore = create<{ build: NewBuild | null; ota: boolean; set: (p: any) => void }>(set => ({
  build: null, ota: false, set: p => set(p),
}));

// Checks both kinds of update: a new app file (APK) and a quick update (EAS Update).
export async function runUpdateCheck(): Promise<{ build: NewBuild | null; ota: 'unsupported' | 'none' | 'ready'; offline: boolean }> {
  let build: NewBuild | null = null, offline = false;
  try {
    const r = await fetch(`${MANIFEST_URL}?t=${Date.now()}`);
    if (r.ok) {
      const j = await r.json();
      if (j?.version && j?.url && newer(String(j.version), installedVersion())) {
        build = { version: String(j.version), url: String(j.url), notes: String(j.notes ?? ''), date: String(j.date ?? '') };
      }
    }
  } catch { offline = true; }
  useUpdateStore.getState().set({ build });

  let ota: 'unsupported' | 'none' | 'ready' = 'unsupported';
  if (Updates.isEnabled) {
    try {
      const r = await Updates.checkForUpdateAsync();
      if (r.isAvailable) { await Updates.fetchUpdateAsync(); ota = 'ready'; useUpdateStore.getState().set({ ota: true }); }
      else ota = 'none';
    } catch { offline = true; }
  }
  return { build, ota, offline };
}
