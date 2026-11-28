import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { BlurView } from 'expo-blur';
import Svg, { Path } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Kind = 'text' | 'image' | 'video' | 'short';
type Post = { id: string; kind: Kind; text: string; uri?: string; likes: number; liked: boolean };
type Msg = { id: string; me: boolean; text: string };
type Tab = 'Home' | 'Shorts' | 'Create' | 'Chats' | 'Profile';
const NAV: Tab[] = ['Home', 'Shorts', 'Create', 'Chats', 'Profile'];
const FILTERS = ['All', 'Videos', 'Photos', 'Posts'] as const;
const ICONS = {
  Home: 'M3 11 L12 4 L21 11 M6 10 V20 H18 V10 M10 20 V15 H14 V20',
  Shorts: 'M9 3 H15 Q19 3 19 7 V17 Q19 21 15 21 H9 Q5 21 5 17 V7 Q5 3 9 3 Z M10 8.5 L15 12 L10 15.5 Z',
  Create: 'M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z M12 8.5 V15.5 M8.5 12 H15.5',
  Chats: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z M8 9 H16 M8 12.5 H13',
  Profile: 'M12 4 A4 4 0 1 1 11.9 4 Z M4 20 Q5 14.5 12 14.5 Q19 14.5 20 20',
  Search: 'M10.5 4 A6.5 6.5 0 1 1 10.4 4 Z M15.5 15.5 L21 21',
  Spark: 'M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z',
};
function Icon({ name, color = '#eef6f6', size = 26 }: { name: keyof typeof ICONS; color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} stroke={color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" fill="none" /></Svg>;
}
function Avatar({ label, size = 40 }: { label: string; size?: number }) {
  return <View style={[s.avatar, { width: size, height: size, borderRadius: size * 0.36 }]}><Text style={[s.avatarText, { fontSize: size * 0.42 }]}>{label}</Text></View>;
}

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(key).then(s => { if (s) setValue(JSON.parse(s)); }).catch(() => {}).finally(() => setReady(true));
  }, [key]);
  useEffect(() => { if (ready) AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {}); }, [key, value, ready]);
  return [value, setValue] as const;
}

function Clip({ uri, height }: { uri: string; height: number }) {
  const player = useVideoPlayer(uri, p => { p.loop = true; });
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width: '100%', height, backgroundColor: '#000' }} />;
}

function Card({ post, like }: { post: Post; like: (id: string) => void }) {
  return (
    <View style={s.post}>
      {post.uri && (post.kind === 'image' ? <Image source={{ uri: post.uri }} style={s.media} /> : <Clip uri={post.uri} height={220} />)}
      <View style={s.meta}>
        <Avatar label="Y" />
        <View style={s.fill}>
          <Text style={s.headline}>{post.text || (post.kind === 'image' ? 'Photo' : 'Video')}</Text>
          <Text style={s.dim}>You · {new Date(Number(post.id)).toLocaleDateString()}</Text>
        </View>
        <Pressable onPress={() => like(post.id)} hitSlop={12}><Text style={s.link}>{post.liked ? '♥' : '♡'} {post.likes}</Text></Pressable>
      </View>
    </View>
  );
}

function Button({ title, onPress, on = true }: { title: string; onPress: () => void; on?: boolean }) {
  return <Pressable onPress={onPress} style={[s.button, !on && s.off]}><Text style={on ? s.buttonText : s.text}>{title}</Text></Pressable>;
}

function Chat({ storeKey, note, reply }: { storeKey: string; note: string; reply?: (t: string) => string }) {
  const [msgs, setMsgs] = useStored<Msg[]>(storeKey, []);
  const [draft, setDraft] = useState('');
  const list = useRef<FlatList<Msg>>(null);
  const send = () => {
    const t = draft.trim(); if (!t) return;
    const id = String(Date.now());
    setMsgs(m => [...m, { id, me: true, text: t }, ...(reply ? [{ id: id + 'r', me: false, text: reply(t) }] : [])]);
    setDraft('');
  };
  return (
    <View style={s.fill}>
      <Text style={s.note}>{note}</Text>
      <FlatList ref={list} data={msgs} keyExtractor={m => m.id} onContentSizeChange={() => list.current?.scrollToEnd()}
        renderItem={({ item }) => <View style={[s.bubble, item.me ? s.mine : s.theirs]}><Text style={s.text}>{item.text}</Text></View>} />
      <View style={s.row}>
        <TextInput style={[s.input, s.fill]} value={draft} onChangeText={setDraft} placeholder="Message" placeholderTextColor="#789" />
        <Button title="Send" onPress={send} />
      </View>
    </View>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('Home');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState<string | null>(null);
  const [room, setRoom] = useState<'notes' | 'lurk' | null>(null);
  const [posts, setPosts] = useStored<Post[]>('posts', []);
  const [text, setText] = useState('');
  const [media, setMedia] = useState<{ uri: string; video: boolean }>();
  const [short, setShort] = useState(false);
  const { height } = useWindowDimensions();
  const like = (id: string) => setPosts(p => p.map(x => x.id === id ? { ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) } : x));
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
    if (!r.canceled) setMedia({ uri: r.assets[0].uri, video: r.assets[0].type === 'video' });
  };
  const publish = () => {
    if (!text.trim() && !media) return;
    const kind: Kind = !media ? 'text' : !media.video ? 'image' : short ? 'short' : 'video';
    setPosts(p => [{ id: String(Date.now()), kind, text: text.trim(), uri: media?.uri, likes: 0, liked: false }, ...p]);
    setText(''); setMedia(undefined); setShort(false); setTab('Home');
  };
  const askLurk = (q: string) => {
    if (/search|find/i.test(q)) {
      const term = q.replace(/.*?(search|find)( for)?/i, '').trim().toLowerCase();
      const hits = term ? posts.filter(p => p.text.toLowerCase().includes(term)) : [];
      return hits.length ? `Found ${hits.length}:\n` + hits.slice(0, 5).map(p => '• ' + p.text).join('\n') : 'No matching posts on this phone.';
    }
    return 'My real model is not connected yet. Right now I can only do this: "search <word>".';
  };
  const go = (t: Tab) => { setTab(t); setRoom(null); setQuery(null); };
  const shorts = posts.filter(p => p.kind === 'short');
  const q = (query ?? '').trim().toLowerCase();
  const feed = posts.filter(p => (q ? p.text.toLowerCase().includes(q)
    : filter === 'All' ? p.kind !== 'short' : p.kind === ({ Videos: 'video', Photos: 'image', Posts: 'text' } as const)[filter]));
  const shelf = filter === 'All' && !q && (
    <View style={s.shelf}>
      <View style={s.shelfHead}><Icon name="Shorts" color="#2ee6c5" /><Text style={s.shelfTitle}>Shorts</Text></View>
      <View style={s.grid}>
        {[0, 1].map(i => <Pressable key={i} style={s.tile} onPress={() => go(shorts[i] ? 'Shorts' : 'Create')}>
          <Icon name={shorts[i] ? 'Shorts' : 'Create'} size={36} color="#2ee6c5" />
          <Text style={s.tileText} numberOfLines={3}>{shorts[i] ? shorts[i].text || 'Watch short' : 'Add a short'}</Text>
        </Pressable>)}
      </View>
    </View>
  );
  const row = (label: string, title: string, sub: string, id: 'notes' | 'lurk') => (
    <Pressable style={s.chatRow} onPress={() => setRoom(id)}>
      <Avatar label={label} size={54} />
      <View style={s.fill}><Text style={s.headline}>{title}</Text><Text style={s.dim}>{sub}</Text></View>
    </Pressable>
  );
  return (
    <View style={s.screen}>
      <StatusBar barStyle="light-content" />
      <View style={s.header}>
        <Avatar label="W" size={34} />
        <Text style={s.title}>worter</Text>
        <Pressable accessibilityLabel="Ask Lurk" hitSlop={10} onPress={() => { go('Chats'); setRoom('lurk'); }}><Icon name="Spark" color="#2ee6c5" /></Pressable>
        <Pressable accessibilityLabel="Search" hitSlop={10} onPress={() => { const open = query === null; go('Home'); setQuery(open ? '' : null); }}><Icon name="Search" /></Pressable>
      </View>
      <KeyboardAvoidingView style={[s.fill, Platform.OS === 'ios' && { paddingBottom: 92 }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {tab === 'Home' && <>
          {query !== null ? <TextInput autoFocus style={[s.input, s.search]} value={query} onChangeText={setQuery} placeholder="Search posts on this phone" placeholderTextColor="#789" />
            : <View style={s.chips}>{FILTERS.map(f => <Pressable key={f} onPress={() => setFilter(f)} style={[s.chip, f === filter && s.chipOn]}><Text style={f === filter ? s.chipTextOn : s.text}>{f}</Text></Pressable>)}</View>}
          <FlatList data={feed} keyExtractor={p => p.id} renderItem={({ item }) => <Card post={item} like={like} />}
            ListEmptyComponent={<Text style={s.note}>{q ? 'No matches.' : 'Nothing here yet. Tap the plus to post.'}</Text>} ListFooterComponent={shelf || undefined} />
        </>}
        {tab === 'Shorts' && <FlatList data={shorts} keyExtractor={p => p.id} pagingEnabled ListEmptyComponent={<Text style={s.note}>No shorts yet.</Text>}
          renderItem={({ item }) => <View style={{ height: height - 190 }}><Clip uri={item.uri!} height={height - 260} /><Text style={s.note}>{item.text}</Text></View>} />}
        {tab === 'Create' && <View style={s.card}>
          <TextInput style={s.input} multiline value={text} onChangeText={setText} placeholder="What's new?" placeholderTextColor="#789" />
          <Button title={media ? (media.video ? 'Video selected' : 'Photo selected') : 'Add photo or video'} onPress={pick} />
          {media?.video && <Button title={short ? 'Posting as Short ✓' : 'Post as Short'} on={short} onPress={() => setShort(!short)} />}
          <Button title="Publish" onPress={publish} />
        </View>}
        {tab === 'Chats' && !room && <View>
          <Text style={s.section}>Messages</Text>
          {row('L', 'Lurk', 'AI placeholder · search your posts', 'lurk')}
          {row('Y', 'My notes', 'Messages stay on this phone', 'notes')}
        </View>}
        {tab === 'Chats' && room && <View style={s.fill}>
          <Pressable onPress={() => setRoom(null)} style={s.back}><Text style={s.link}>‹ All chats</Text></Pressable>
          {room === 'lurk' ? <Chat key="lurk" storeKey="lurk" note='Lurk (placeholder). Try "search hello".' reply={askLurk} />
            : <Chat key="chat" storeKey="chat" note="Prototype: messages stay on this phone." />}
        </View>}
        {tab === 'Profile' && <FlatList data={posts} keyExtractor={p => p.id} renderItem={({ item }) => <Card post={item} like={like} />}
          ListHeaderComponent={<View style={s.profile}><Avatar label="Y" size={80} /><Text style={s.shelfTitle}>You</Text><Text style={s.dim}>{posts.length} posts on this phone</Text></View>} />}
      </KeyboardAvoidingView>
      {Platform.OS === 'ios' ? (
        <View style={s.floatWrap} pointerEvents="box-none">
          <BlurView intensity={55} tint="dark" style={s.float}>
            {NAV.map(t => <Pressable key={t} accessibilityLabel={t} onPress={() => go(t)} style={s.floatTab}>
              <View style={[s.floatPill, t === tab && s.floatPillOn]}><Icon name={t} color={t === tab ? '#ffffff' : '#c9d4d8'} size={t === 'Create' ? 30 : 26} /></View>
            </Pressable>)}
          </BlurView>
        </View>
      ) : (
      <View style={s.tabs}>{NAV.map(t => <Pressable key={t} accessibilityLabel={t} onPress={() => go(t)} style={s.tab}>
        <View style={[s.pill, t === tab && s.pillOn]}><Icon name={t} color={t === tab ? '#2ee6c5' : '#c5d1d6'} size={t === 'Create' ? 32 : 26} /></View>
        <Text style={t === tab ? s.navOn : s.nav}>{t}</Text>
      </Pressable>)}</View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#081217', paddingTop: 56, paddingBottom: 24 }, fill: { flex: 1 },
  title: { flex: 1, color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: -1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingBottom: 10 },
  avatar: { backgroundColor: '#2ee6c5', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: '#06231e', fontWeight: '900' },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 10 }, chip: { backgroundColor: '#15262d', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  chipOn: { backgroundColor: '#2ee6c5' }, chipTextOn: { color: '#06231e', fontSize: 16, fontWeight: '700' }, search: { marginHorizontal: 12, marginBottom: 10 },
  post: { marginBottom: 14, backgroundColor: '#101d23' }, meta: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  headline: { color: '#fff', fontSize: 16, fontWeight: '700' },
  shelf: { paddingVertical: 12 }, shelfHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  shelfTitle: { color: '#fff', fontSize: 22, fontWeight: '900' }, grid: { flexDirection: 'row', gap: 8, paddingHorizontal: 8 },
  tile: { flex: 1, aspectRatio: 0.62, borderRadius: 18, backgroundColor: '#15262d', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 12 },
  tileText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  section: { color: '#fff', fontSize: 20, fontWeight: '800', padding: 16 }, chatRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  back: { paddingHorizontal: 16, paddingVertical: 8 }, profile: { alignItems: 'center', gap: 8, padding: 20 },
  pill: { height: 36, width: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, pillOn: { backgroundColor: '#15332f' },
  nav: { color: '#8fa0a8', fontSize: 11 }, navOn: { color: '#2ee6c5', fontSize: 11, fontWeight: '700' },
  card: { backgroundColor: '#101d23', margin: 8, padding: 12, borderRadius: 14, gap: 10 },
  text: { color: '#fff', fontSize: 16 }, bold: { color: '#fff', fontWeight: '700' }, dim: { color: '#8a94ad', fontSize: 12 },
  note: { color: '#8a94ad', padding: 16, textAlign: 'center' }, link: { color: '#2ee6c5', fontWeight: '700', fontSize: 13 },
  media: { width: '100%', height: 260, borderRadius: 10 }, row: { flexDirection: 'row', gap: 8, padding: 8 },
  input: { color: '#fff', backgroundColor: '#15262d', borderRadius: 10, padding: 12 },
  button: { backgroundColor: '#2ee6c5', borderRadius: 10, padding: 12, alignItems: 'center' }, off: { backgroundColor: '#15262d' },
  buttonText: { color: '#06231e', fontWeight: '700' }, bubble: { margin: 6, padding: 10, borderRadius: 12, maxWidth: '80%' },
  mine: { alignSelf: 'flex-end', backgroundColor: '#14705f' }, theirs: { alignSelf: 'flex-start', backgroundColor: '#15262d' },
  floatWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: 28 },
  float: { flexDirection: 'row', width: '90%', maxWidth: 420, height: 66, borderRadius: 33, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 6, backgroundColor: 'rgba(20,32,38,0.55)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  floatTab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  floatPill: { height: 54, width: 66, borderRadius: 27, alignItems: 'center', justifyContent: 'center' }, floatPillOn: { backgroundColor: 'rgba(255,255,255,0.2)' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#15262d' }, tab: { flex: 1, alignItems: 'center', paddingTop: 8, gap: 2 },
});
