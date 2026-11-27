import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Kind = 'text' | 'image' | 'video' | 'short';
type Post = { id: string; kind: Kind; text: string; uri?: string; likes: number; liked: boolean };
type Msg = { id: string; me: boolean; text: string };
const TABS = ['Home', 'Shorts', 'Videos', 'Create', 'Chat', 'Lurk'] as const;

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
    <View style={s.card}>
      <Text style={s.bold}>You</Text>
      {!!post.text && <Text style={s.text}>{post.text}</Text>}
      {post.uri && (post.kind === 'image' ? <Image source={{ uri: post.uri }} style={s.media} /> : <Clip uri={post.uri} height={220} />)}
      <Pressable onPress={() => like(post.id)}><Text style={s.link}>{post.liked ? '♥' : '♡'} {post.likes}</Text></Pressable>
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
  const [tab, setTab] = useState<(typeof TABS)[number]>('Home');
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
  const feed = tab === 'Home' ? posts : posts.filter(p => p.kind === (tab === 'Shorts' ? 'short' : 'video'));
  return (
    <View style={s.screen}>
      <StatusBar barStyle="light-content" />
      <Text style={s.title}>Worter</Text>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {(tab === 'Home' || tab === 'Videos') && <FlatList data={feed} keyExtractor={p => p.id} ListEmptyComponent={<Text style={s.note}>Nothing here yet. Tap Create.</Text>} renderItem={({ item }) => <Card post={item} like={like} />} />}
        {tab === 'Shorts' && <FlatList data={feed} keyExtractor={p => p.id} pagingEnabled ListEmptyComponent={<Text style={s.note}>No shorts yet.</Text>}
          renderItem={({ item }) => <View style={{ height: height - 180 }}><Clip uri={item.uri!} height={height - 240} /><Text style={s.note}>{item.text}</Text></View>} />}
        {tab === 'Create' && <View style={s.card}>
          <TextInput style={s.input} multiline value={text} onChangeText={setText} placeholder="What's new?" placeholderTextColor="#789" />
          <Button title={media ? (media.video ? 'Video selected' : 'Photo selected') : 'Add photo or video'} onPress={pick} />
          {media?.video && <Button title={short ? 'Posting as Short ✓' : 'Post as Short'} on={short} onPress={() => setShort(!short)} />}
          <Button title="Publish" onPress={publish} />
        </View>}
        {tab === 'Chat' && <Chat key="chat" storeKey="chat" note="Prototype: messages stay on this phone." />}
        {tab === 'Lurk' && <Chat key="lurk" storeKey="lurk" note='Lurk (placeholder). Try "search hello".' reply={askLurk} />}
      </KeyboardAvoidingView>
      <View style={s.tabs}>{TABS.map(t => <Pressable key={t} onPress={() => setTab(t)} style={s.tab}><Text style={t === tab ? s.link : s.dim}>{t}</Text></Pressable>)}</View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b1020', paddingTop: 56, paddingBottom: 24 }, fill: { flex: 1 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800', paddingHorizontal: 16, paddingBottom: 8 },
  card: { backgroundColor: '#151c33', margin: 8, padding: 12, borderRadius: 14, gap: 10 },
  text: { color: '#fff', fontSize: 16 }, bold: { color: '#fff', fontWeight: '700' }, dim: { color: '#8a94ad', fontSize: 12 },
  note: { color: '#8a94ad', padding: 16, textAlign: 'center' }, link: { color: '#4da3ff', fontWeight: '700', fontSize: 13 },
  media: { width: '100%', height: 260, borderRadius: 10 }, row: { flexDirection: 'row', gap: 8, padding: 8 },
  input: { color: '#fff', backgroundColor: '#202945', borderRadius: 10, padding: 12 },
  button: { backgroundColor: '#2f6bff', borderRadius: 10, padding: 12, alignItems: 'center' }, off: { backgroundColor: '#202945' },
  buttonText: { color: '#fff', fontWeight: '700' }, bubble: { margin: 6, padding: 10, borderRadius: 12, maxWidth: '80%' },
  mine: { alignSelf: 'flex-end', backgroundColor: '#2f6bff' }, theirs: { alignSelf: 'flex-start', backgroundColor: '#202945' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#202945' }, tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
});
