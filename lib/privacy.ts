import * as LocalAuth from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { create } from 'zustand';
import { setSetting } from './settings';

type P = {
  discreet: boolean; locked: boolean;
  toggleDiscreet: () => void; setDiscreet: (v: boolean) => void;
  unlock: () => void; lock: () => void;
};

export const usePrivacy = create<P>((set, get) => ({
  discreet: false,
  locked: true,
  toggleDiscreet: () => {
    const v = !get().discreet;
    set({ discreet: v });
    setSetting('discreet', v ? '1' : '0');
  },
  setDiscreet: v => set({ discreet: v }),
  unlock: () => set({ locked: false }),
  lock: () => set({ locked: true }),
}));

export const mask = (label: string, discreet: boolean) => (discreet ? '•••' : label);

export async function authenticate(): Promise<boolean> {
  const hasHw = await LocalAuth.hasHardwareAsync();
  if (hasHw && (await LocalAuth.isEnrolledAsync())) {
    const r = await LocalAuth.authenticateAsync({ promptMessage: 'Unlock Muhasabah' });
    return r.success;
  }
  return false;
}

const hash = (pin: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, 'muhasabah:' + pin);
export async function setPin(pin: string) { await SecureStore.setItemAsync('pin_hash', await hash(pin)); }
export async function checkPin(pin: string) { return (await hash(pin)) === (await SecureStore.getItemAsync('pin_hash')); }
export async function hasPin() { return !!(await SecureStore.getItemAsync('pin_hash')); }
export async function clearPin() { await SecureStore.deleteItemAsync('pin_hash'); }
