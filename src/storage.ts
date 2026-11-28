import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FS from 'expo-file-system/legacy';

export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(key).then(s => { if (s) setValue(JSON.parse(s)); }).catch(() => {}).finally(() => setReady(true));
  }, [key]);
  useEffect(() => { if (ready) AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {}); }, [key, value, ready]);
  return [value, setValue, ready] as const;
}

const DIR = (FS.documentDirectory ?? '') + 'media/';

// Copy a picked photo/video into the app's own folder and keep only its file name,
// because the full path can change when the app is updated.
export async function saveMedia(uri: string): Promise<string> {
  try {
    await FS.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
    const ext = (uri.split('?')[0].split('.').pop() || 'bin').slice(0, 5);
    const name = `${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`;
    await FS.copyAsync({ from: uri, to: DIR + name });
    return name;
  } catch { return uri; }
}
export const mediaUri = (m?: string) => (!m ? undefined : /^(file|http|content|ph|assets-library):/.test(m) ? m : DIR + m);
export async function deleteMedia(m?: string) {
  if (m && !/:/.test(m)) { try { await FS.deleteAsync(DIR + m, { idempotent: true }); } catch {} }
}
