import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import App from '../App';
import { Avatar, Button, C, Icon } from './ui';
import { CountryPicker } from './CountryPicker';
import { COUNTRIES, fullNumber } from './countries';

const API = 'https://worter-server.vercel.app';
export type Me = { id: number; name: string; phone: string | null; email?: string | null; verified: boolean; avatar: string | null };
type Session = { token: string; user: Me };
class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

async function api(path: string, token?: string, body?: object, method?: string) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(API + path, { method: method ?? (body ? 'POST' : 'GET'), signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new ApiError(j.error ?? 'The server is not available. Try again.', r.status);
    return j;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('Cannot reach Worter. Check your internet and try again.', 0);
  } finally { clearTimeout(timer); }
}

export default function Root() {
  const [session, setSession] = useState<Session | null>();
  const [signup, setSignup] = useState(true);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(() => COUNTRIES.find(c => c.iso === 'AM')!);
  const [picking, setPicking] = useState(false);
  const [show, setShow] = useState(false);
  const [method, setMethod] = useState<'telegram' | 'email'>('telegram');
  const [emailReady, setEmailReady] = useState(false);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const store = useCallback((s: Session | null) => {
    setSession(s);
    (s ? AsyncStorage.setItem('session', JSON.stringify(s)) : AsyncStorage.removeItem('session')).catch(() => {});
  }, []);
  const logout = useCallback(() => { store(null); setSignup(false); setPassword(''); setShow(false); setPhone(''); setLink(''); setMethod('telegram'); setEmail(''); setSentTo(''); setCode(''); setError(''); }, [store]);
  const refresh = useCallback(async (s: Session) => {
    try { const { user } = await api('/me', s.token); store({ token: s.token, user }); }
    catch (e) { const code = (e as ApiError).status; if (code === 401 || code === 403) { logout(); setError((e as Error).message); } }
  }, [store, logout]);

  useEffect(() => {
    AsyncStorage.getItem('session').then(v => { const s: Session | null = v ? JSON.parse(v) : null; setSession(s); if (s) refresh(s); }).catch(() => setSession(null));
  }, [refresh]);
  useEffect(() => {
    if (!session) return;
    const sub = AppState.addEventListener('change', st => { if (st === 'active') refresh(session); });
    const timer = link && !session.user.verified ? setInterval(() => refresh(session), 3000) : undefined;
    return () => { sub.remove(); if (timer) clearInterval(timer); };
  }, [session, link, refresh]);

  const unverified = !!session && !session.user.verified;
  useEffect(() => { if (unverified) api('/health').then(h => setEmailReady(!!h.email)).catch(() => {}); }, [unverified]);
  const sendCode = () => run(async () => {
    const to = email.trim(); await api('/verify/email/start', session!.token, { email: to }); setSentTo(to); setCode('');
  });
  const confirmCode = () => run(async () => {
    const { user } = await api('/verify/email/confirm', session!.token, { code });
    store({ token: session!.token, user });
  });

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const submit = () => run(async () => store(await api(signup ? '/auth/signup' : '/auth/login', undefined, { name: name.trim(), password })));
  const pickAvatar = () => run(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.1, base64: true });
    if (r.canceled || !r.assets[0].base64) return;
    const data = r.assets[0].base64;
    const type = data.startsWith('iVBOR') ? 'png' : 'jpeg';
    const { user } = await api('/me/avatar', session!.token, { avatar: `data:image/${type};base64,${data}` }, 'PUT');
    store({ token: session!.token, user });
  });
  const verify = () => run(async () => {
    const { url } = await api('/verify/telegram', session!.token, { phone: fullNumber(country, phone) });
    setLink(url); await Linking.openURL(url);
  });

  if (session === undefined) return <View style={[s.screen, s.center]}><ActivityIndicator color={C.mint} /></View>;
  if (session?.user.verified && session.user.avatar) return <App me={session.user} onLogout={logout} />;

  const step = !session ? 'account' : !session.user.avatar ? 'avatar' : 'phone';
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {step === 'account' && <View style={s.logo}><Avatar label="W" size={76} /></View>}
        {step === 'account' && <>
          <Text style={s.title}>{signup ? 'Create your account' : 'Welcome back'}</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Name (English letters, numbers, _ .)" placeholderTextColor="#789" autoCapitalize="none" autoCorrect={false} />
          <View style={s.field}>
            <TextInput style={s.fieldInput} value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" placeholderTextColor="#789" secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} />
            <Pressable style={s.eye} onPress={() => setShow(!show)} hitSlop={8} accessibilityLabel={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'EyeOff' : 'Eye'} color={C.dim} /></Pressable>
          </View>
          <Button title={busy ? 'Please wait…' : signup ? 'Sign up' : 'Log in'} onPress={() => { if (!busy) submit(); }} />
          <Pressable onPress={() => { setSignup(!signup); setError(''); }}><Text style={s.link}>{signup ? 'I already have an account' : 'Create a new account'}</Text></Pressable>
        </>}
        {step === 'avatar' && <>
          <Text style={s.title}>Add your profile photo</Text>
          <Button title={busy ? 'Uploading…' : 'Choose photo'} onPress={() => { if (!busy) pickAvatar(); }} />
        </>}
        {step === 'phone' && <>
          <Pressable onPress={() => { if (!busy) pickAvatar(); }} style={s.photoWrap} accessibilityLabel="Change profile photo"><Image source={{ uri: session!.user.avatar! }} style={s.photo} /><View style={s.photoBadge}><Icon name="Edit" color={C.ink} size={16} /></View></Pressable>
          <Text style={{ color: C.dim, textAlign: 'center', fontSize: 13 }}>{busy ? 'Uploading…' : 'Tap your photo to change it'}</Text>
          <Text style={s.title}>Verify your account</Text>
          {emailReady && <View style={s.phoneRow}>
            <View style={{ flex: 1 }}><Button title="Telegram" on={method === 'telegram'} onPress={() => { setMethod('telegram'); setError(''); }} /></View>
            <View style={{ flex: 1 }}><Button title="Email" on={method === 'email'} onPress={() => { setMethod('email'); setError(''); }} /></View>
          </View>}
          {method === 'email' && <>
            <Text style={s.note}>We’ll email you a 6-digit code. Your email is saved on Worter’s server.</Text>
            <TextInput style={s.input} value={email} onChangeText={v => { setEmail(v); setSentTo(''); }} placeholder="Email address" placeholderTextColor="#789" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
            <Button title={busy ? 'Please wait…' : sentTo ? 'Send a new code' : 'Send code'} on={!sentTo} onPress={() => { if (!busy) sendCode(); }} />
            {!!sentTo && <>
              <Text style={s.note}>Code sent to {sentTo}. Check spam too.</Text>
              <TextInput style={s.input} value={code} onChangeText={setCode} placeholder="6-digit code" placeholderTextColor="#789" keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} />
              <Button title="Verify email" on={code.length === 6} onPress={() => { if (!busy && code.length === 6) confirmCode(); }} />
            </>}
          </>}
          {method === 'telegram' && <>
          <Text style={s.note}>Enter the number your Telegram account uses. In Telegram, tap Start, then “Share my number”. Come back here afterwards. Your number is saved on Worter’s server.</Text>
          <View style={s.phoneRow}>
            <Pressable style={s.country} onPress={() => setPicking(true)} accessibilityLabel={`Country: ${country.name}`}><Text style={s.countryText}>{country.flag} +{country.code} ▾</Text></Pressable>
            <TextInput style={[s.input, { flex: 1 }]} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone number" placeholderTextColor="#789" />
          </View>
          {picking && <CountryPicker onClose={() => setPicking(false)} onPick={c => { setCountry(c); setPicking(false); }} />}
          <Button title={busy ? 'Please wait…' : 'Verify with Telegram'} onPress={() => { if (!busy) verify(); }} />
          {!!link && <><Button title="I’ve shared my number" on={false} onPress={() => run(() => refresh(session!))} /><Text style={s.note}>Waiting for verification…</Text></>}
          </>}
        </>}
        {!!error && <Text style={s.error}>{error}</Text>}
        {!!session && <Pressable onPress={logout}><Text style={s.link}>Log out</Text></Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg }, center: { alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14 }, logo: { alignItems: 'center' }, photoWrap: { alignSelf: 'center' }, photoBadge: { position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 24, fontWeight: '800', textAlign: 'center' },
  input: { color: C.text, backgroundColor: C.surface, borderRadius: 12, padding: 14, fontSize: 16 },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12 },
  fieldInput: { flex: 1, color: C.text, padding: 14, fontSize: 16 }, eye: { paddingHorizontal: 14 },
  phoneRow: { flexDirection: 'row', gap: 8 }, country: { backgroundColor: C.surface, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center' }, countryText: { color: C.text, fontSize: 16 },
  link: { color: C.mint, textAlign: 'center', padding: 8, fontWeight: '700' }, note: { color: C.dim, textAlign: 'center' },
  error: { color: C.danger, textAlign: 'center' }, photo: { width: 96, height: 96, borderRadius: 48, alignSelf: 'center' },
});
