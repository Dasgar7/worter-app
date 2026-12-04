import { useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { Me } from './src/Auth';
import TabView, { type AppleIcon } from 'react-native-bottom-tabs';
import { Avatar, Button, Icon } from './src/ui';
import { PostCard, Patch } from './src/PostCard';
import { StoryShelf, StoryViewer } from './src/Stories';
import { Kind, Msg, Post, Story, Vote, normalize } from './src/types';
import { deleteMedia, saveMedia, useStored } from './src/storage';

type Tab = 'Home' | 'Shorts' | 'Create' | 'Chats' | 'Profile';
const NAV: Tab[] = ['Home', 'Shorts', 'Create', 'Chats', 'Profile'];
const FILTERS = ['All', 'Videos', 'Photos', 'Posts'] as const;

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

export default function App({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('Home');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [query, setQuery] = useState<string | null>(null);
  const [room, setRoom] = useState<'notes' | 'lurk' | null>(null);
  const [rawPosts, setPosts] = useStored<any[]>('posts', []);
  const posts: Post[] = rawPosts.map(normalize);
  const update = (fn: (p: Post[]) => Post[]) => setPosts(r => fn(r.map(normalize)));
  const [rawStories, setStories] = useStored<Story[]>('stories', []);
  const stories = rawStories.filter(x => Date.now() - x.at < 864e5);
  const [viewing, setViewing] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [media, setMedia] = useState<{ uri: string; video: boolean }>();
  const [short, setShort] = useState(false);
  const { height } = useWindowDimensions();
  const vote = (id: string, v: Exclude<Vote, null>) => update(p => p.map(x => {
    if (x.id !== id) return x;
    const same = x.vote === v;
    return { ...x, vote: same ? null : v,
      likes: x.likes + (v === 'like' ? (same ? -1 : 1) : 0) + (x.vote === 'like' && v === 'dislike' ? -1 : 0),
      dislikes: x.dislikes + (v === 'dislike' ? (same ? -1 : 1) : 0) + (x.vote === 'dislike' && v === 'like' ? -1 : 0) };
  }));
  const comment = (id: string, t: string) => update(p => p.map(x => x.id === id ? { ...x, comments: [...x.comments, { id: String(Date.now()), text: t, at: Date.now() }] } : x));
  const save = (id: string, patch: Patch) => update(p => p.map(x => x.id === id ? { ...x, ...patch } : x));
  const remove = async (id: string) => { await deleteMedia(posts.find(x => x.id === id)?.media); update(p => p.filter(x => x.id !== id)); };
  const deleteStory = (id: string) => { deleteMedia(stories.find(x => x.id === id)?.media); setStories(r => r.filter(x => x.id !== id)); };
  const addStory = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
    if (r.canceled) return;
    const media = await saveMedia(r.assets[0].uri);
    setStories(list => [...list, { id: String(Date.now()), media, video: r.assets[0].type === 'video', at: Date.now() }]);
  };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
    if (!r.canceled) setMedia({ uri: r.assets[0].uri, video: r.assets[0].type === 'video' });
  };
  const publish = async () => {
    if (!title.trim() && !text.trim() && !media) return;
    const kind: Kind = !media ? 'text' : !media.video ? 'image' : short ? 'short' : 'video';
    const saved = media ? await saveMedia(media.uri) : undefined;
    update(p => [{ id: String(Date.now()), kind, title: title.trim(), text: text.trim(), media: saved, likes: 0, dislikes: 0, vote: null, comments: [], at: Date.now() }, ...p]);
    setTitle(''); setText(''); setMedia(undefined); setShort(false); setTab('Home');
  };
  const card = (item: Post, mediaHeight?: number) => <PostCard post={item} mediaHeight={mediaHeight} onVote={vote} onComment={comment} onSave={save} onDelete={remove} />;
  const askLurk = (q: string) => {
    if (/search|find/i.test(q)) {
      const term = q.replace(/.*?(search|find)( for)?/i, '').trim().toLowerCase();
      const hits = term ? posts.filter(p => `${p.title} ${p.text}`.toLowerCase().includes(term)) : [];
      return hits.length ? `Found ${hits.length}:\n` + hits.slice(0, 5).map(p => '• ' + (p.title || p.text)).join('\n') : 'No matching posts on this phone.';
    }
    return 'My real model is not connected yet. Right now I can only do this: "search <word>".';
  };
  const go = (t: Tab) => { setTab(t); setRoom(null); setQuery(null); };
  const shorts = posts.filter(p => p.kind === 'short');
  const q = (query ?? '').trim().toLowerCase();
  const feed = posts.filter(p => (q ? `${p.title} ${p.text}`.toLowerCase().includes(q)
    : filter === 'All' ? p.kind !== 'short' : p.kind === ({ Videos: 'video', Photos: 'image', Posts: 'text' } as const)[filter]));
  const shelf = filter === 'All' && !q && (
    <View style={s.shelf}>
      <View style={s.shelfHead}><Icon name="Shorts" color="#22c55e" /><Text style={s.shelfTitle}>Shorts</Text></View>
      <View style={s.grid}>
        {[0, 1].map(i => <Pressable key={i} style={s.tile} onPress={() => go(shorts[i] ? 'Shorts' : 'Create')}>
          <Icon name={shorts[i] ? 'Shorts' : 'Create'} size={36} color="#22c55e" />
          <Text style={s.tileText} numberOfLines={3}>{shorts[i] ? shorts[i].title || shorts[i].text || 'Watch short' : 'Add a short'}</Text>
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
  const screen = (t: Tab) => (
    <View style={[s.screen, Platform.OS === 'ios' && { paddingBottom: 0 }]}>
      <StatusBar barStyle="light-content" />
      <View style={s.header}>
        <Avatar label="W" size={34} />
        <Text style={s.title}>worter</Text>
        <Pressable accessibilityLabel="Ask Lurk" hitSlop={10} onPress={() => { go('Chats'); setRoom('lurk'); }}><Icon name="Spark" color="#22c55e" /></Pressable>
        <Pressable accessibilityLabel="Search" hitSlop={10} onPress={() => { const open = query === null; go('Home'); setQuery(open ? '' : null); }}><Icon name="Search" /></Pressable>
      </View>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {t === 'Home' && <>
          {query === null && <StoryShelf stories={stories} onAdd={addStory} onOpen={() => setViewing(true)} />}
          {query !== null ? <TextInput autoFocus style={[s.input, s.search]} value={query} onChangeText={setQuery} placeholder="Search posts on this phone" placeholderTextColor="#789" />
            : <View style={s.chips}>{FILTERS.map(f => <Pressable key={f} onPress={() => setFilter(f)} style={[s.chip, f === filter && s.chipOn]}><Text style={f === filter ? s.chipTextOn : s.text}>{f}</Text></Pressable>)}</View>}
          <FlatList data={feed} keyExtractor={p => p.id} renderItem={({ item }) => card(item)}
            ListEmptyComponent={<Text style={s.note}>{q ? 'No matches.' : 'Nothing here yet. Tap the plus to post.'}</Text>} ListFooterComponent={shelf || undefined} />
        </>}
        {t === 'Shorts' && <FlatList data={shorts} keyExtractor={p => p.id} pagingEnabled ListEmptyComponent={<Text style={s.note}>No shorts yet.</Text>}
          renderItem={({ item }) => <View style={{ height: height - 190 }}>{card(item, height - 380)}</View>} />}
        {t === 'Create' && <View style={s.card}>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor="#789" />
          <TextInput style={s.input} multiline value={text} onChangeText={setText} placeholder="Description (optional)" placeholderTextColor="#789" />
          <Button title={media ? (media.video ? 'Video selected' : 'Photo selected') : 'Add photo or video'} onPress={pick} />
          {media?.video && <Button title={short ? 'Posting as Short ✓' : 'Post as Short'} on={short} onPress={() => setShort(!short)} />}
          <Button title="Publish" onPress={publish} />
        </View>}
        {t === 'Chats' && !room && <View>
          <Text style={s.section}>Messages</Text>
          {row('L', 'Lurk', 'AI placeholder · search your posts', 'lurk')}
          {row('Y', 'My notes', 'Messages stay on this phone', 'notes')}
        </View>}
        {t === 'Chats' && room && <View style={s.fill}>
          <Pressable onPress={() => setRoom(null)} style={s.back}><Text style={s.link}>‹ All chats</Text></Pressable>
          {room === 'lurk' ? <Chat key="lurk" storeKey="lurk" note='Lurk (placeholder). Try "search hello".' reply={askLurk} />
            : <Chat key="chat" storeKey="chat" note="Prototype: messages stay on this phone." />}
        </View>}
        {t === 'Profile' && <FlatList data={posts} keyExtractor={p => p.id} renderItem={({ item }) => card(item)}
          ListHeaderComponent={<View style={s.profile}>{me.avatar ? <Image source={{ uri: me.avatar }} style={{ width: 80, height: 80, borderRadius: 40 }} /> : <Avatar label={me.name[0]} size={80} />}<Text style={s.shelfTitle}>{me.name}</Text><Text style={s.dim}>{me.phone || me.email} · verified</Text><Text style={s.dim}>{posts.length} posts on this phone</Text><Button title="Log out" on={false} onPress={onLogout} /></View>} />}
      </KeyboardAvoidingView>
    </View>
  );
  const sf = (name: AppleIcon['sfSymbol']): AppleIcon => ({ sfSymbol: name });
  const routes = [
    { key: 'Home', title: 'Home', focusedIcon: sf('house.fill'), unfocusedIcon: sf('house') },
    { key: 'Shorts', title: 'Shorts', focusedIcon: sf('play.rectangle.fill'), unfocusedIcon: sf('play.rectangle') },
    { key: 'Create', title: 'Create', focusedIcon: sf('plus.circle.fill'), unfocusedIcon: sf('plus.circle') },
    { key: 'Chats', title: 'Chats', focusedIcon: sf('bubble.left.and.bubble.right.fill'), unfocusedIcon: sf('bubble.left.and.bubble.right') },
    { key: 'Profile', title: 'Profile', focusedIcon: sf('person.crop.circle.fill'), unfocusedIcon: sf('person.crop.circle') },
  ];
  return (
    <View style={s.fill}>
      {Platform.OS === 'ios' ? (
        <TabView
          navigationState={{ index: NAV.indexOf(tab), routes }}
          onIndexChange={i => go(NAV[i])}
          renderScene={({ route }) => screen(route.key as Tab)}
          tabBarActiveTintColor="#22c55e"
          hapticFeedbackEnabled
        />
      ) : (
        <View style={s.fill}>
          {screen(tab)}
      <View style={s.tabs}>{NAV.map(t => <Pressable key={t} accessibilityLabel={t} onPress={() => go(t)} style={s.tab}>
        <View style={[s.pill, t === tab && s.pillOn]}><Icon name={t} color={t === tab ? '#22c55e' : '#c7c7c7'} size={t === 'Create' ? 32 : 26} /></View>
        <Text style={t === tab ? s.navOn : s.nav}>{t}</Text>
      </Pressable>)}</View>
        </View>
      )}
      {viewing && stories.length > 0 && <StoryViewer stories={stories} onClose={() => setViewing(false)} onDelete={deleteStory} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', paddingTop: 56, paddingBottom: 24 }, fill: { flex: 1 },
  title: { flex: 1, color: '#fff', fontSize: 26, fontWeight: '900', letterSpacing: -1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingBottom: 10 },
  avatar: { backgroundColor: '#22c55e', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: '#052e16', fontWeight: '900' },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 10 }, chip: { backgroundColor: '#1c1c1c', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  chipOn: { backgroundColor: '#22c55e' }, chipTextOn: { color: '#052e16', fontSize: 16, fontWeight: '700' }, search: { marginHorizontal: 12, marginBottom: 10 },
  post: { marginBottom: 14, backgroundColor: '#121212' }, meta: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  headline: { color: '#fff', fontSize: 16, fontWeight: '700' },
  shelf: { paddingVertical: 12 }, shelfHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  shelfTitle: { color: '#fff', fontSize: 22, fontWeight: '900' }, grid: { flexDirection: 'row', gap: 8, paddingHorizontal: 8 },
  tile: { flex: 1, aspectRatio: 0.62, borderRadius: 18, backgroundColor: '#1c1c1c', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 12 },
  tileText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  section: { color: '#fff', fontSize: 20, fontWeight: '800', padding: 16 }, chatRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 10 },
  back: { paddingHorizontal: 16, paddingVertical: 8 }, profile: { alignItems: 'center', gap: 8, padding: 20 },
  pill: { height: 36, width: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, pillOn: { backgroundColor: '#14261a' },
  nav: { color: '#a8a8a8', fontSize: 11 }, navOn: { color: '#22c55e', fontSize: 11, fontWeight: '700' },
  card: { backgroundColor: '#121212', margin: 8, padding: 12, borderRadius: 14, gap: 10 },
  text: { color: '#fff', fontSize: 16 }, bold: { color: '#fff', fontWeight: '700' }, dim: { color: '#8a94ad', fontSize: 12 },
  note: { color: '#8a94ad', padding: 16, textAlign: 'center' }, link: { color: '#22c55e', fontWeight: '700', fontSize: 13 },
  media: { width: '100%', height: 260, borderRadius: 10 }, row: { flexDirection: 'row', gap: 8, padding: 8 },
  input: { color: '#fff', backgroundColor: '#1c1c1c', borderRadius: 10, padding: 12 },
  button: { backgroundColor: '#22c55e', borderRadius: 10, padding: 12, alignItems: 'center' }, off: { backgroundColor: '#1c1c1c' },
  buttonText: { color: '#052e16', fontWeight: '700' }, bubble: { margin: 6, padding: 10, borderRadius: 12, maxWidth: '80%' },
  mine: { alignSelf: 'flex-end', backgroundColor: '#166534' }, theirs: { alignSelf: 'flex-start', backgroundColor: '#1c1c1c' },
  floatWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: 28 },
  float: { flexDirection: 'row', width: '90%', maxWidth: 420, height: 66, borderRadius: 33, overflow: 'hidden', alignItems: 'center', paddingHorizontal: 6, backgroundColor: 'rgba(20,32,38,0.55)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)' },
  floatTab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  floatPill: { height: 54, width: 66, borderRadius: 27, alignItems: 'center', justifyContent: 'center' }, floatPillOn: { backgroundColor: 'rgba(255,255,255,0.2)' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#1c1c1c' }, tab: { flex: 1, alignItems: 'center', paddingTop: 8, gap: 2 },
});
