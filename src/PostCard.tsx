import { useState } from 'react';
import { Alert, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Avatar, Button, C, Clip, Icon } from './ui';
import { Kind, Post, Vote } from './types';
import { deleteMedia, mediaUri, saveMedia } from './storage';

export type Patch = Partial<Pick<Post, 'title' | 'text' | 'media' | 'kind'>>;
type Props = {
  post: Post; mediaHeight?: number;
  onVote: (id: string, v: Exclude<Vote, null>) => void;
  onComment: (id: string, text: string) => void;
  onSave: (id: string, patch: Patch) => void;
  onDelete: (id: string) => void;
};

function Stat({ icon, label, active, onPress }: { icon: 'Like' | 'Dislike' | 'Comment'; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityLabel={icon} style={[s.stat, active && s.statOn]}>
      <Icon name={icon} size={20} color={active ? C.ink : C.text} />
      <Text style={[s.statText, active && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function PostCard({ post, mediaHeight = 220, onVote, onComment, onSave, onDelete }: Props) {
  const [sheet, setSheet] = useState<'comments' | 'edit' | null>(null);
  const uri = mediaUri(post.media);
  const menu = () => Alert.alert('Your post', undefined, [
    { text: 'Edit', onPress: () => setSheet('edit') },
    { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Delete this post?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => onDelete(post.id) }]) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  return (
    <View style={s.post}>
      {uri && (post.kind === 'image' ? <Image source={{ uri }} style={s.image} /> : <Clip uri={uri} height={mediaHeight} />)}
      <View style={s.meta}>
        <Avatar label="Y" />
        <View style={s.grow}>
          <Text style={s.headline}>{post.title || post.text || (post.kind === 'image' ? 'Photo' : 'Video')}</Text>
          {!!post.title && !!post.text && <Text style={s.body}>{post.text}</Text>}
          <Text style={s.dim}>You · {new Date(post.at).toLocaleDateString()}</Text>
        </View>
        <Pressable onPress={menu} hitSlop={12} accessibilityLabel="Post options"><Icon name="More" width={3} /></Pressable>
      </View>
      <View style={s.actions}>
        <Stat icon="Like" label={String(post.likes)} active={post.vote === 'like'} onPress={() => onVote(post.id, 'like')} />
        <Stat icon="Dislike" label={String(post.dislikes)} active={post.vote === 'dislike'} onPress={() => onVote(post.id, 'dislike')} />
        <Stat icon="Comment" label={String(post.comments.length)} onPress={() => setSheet('comments')} />
      </View>
      {sheet === 'comments' && <Comments post={post} onClose={() => setSheet(null)} onComment={onComment} />}
      {sheet === 'edit' && <Edit post={post} onClose={() => setSheet(null)} onSave={onSave} />}
    </View>
  );
}

function Comments({ post, onClose, onComment }: { post: Post; onClose: () => void; onComment: Props['onComment'] }) {
  const [draft, setDraft] = useState('');
  const send = () => { if (draft.trim()) { onComment(post.id, draft.trim()); setDraft(''); } };
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.sheet}>
        <View style={s.sheetHead}><Text style={s.sheetTitle}>Comments · {post.comments.length}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Icon name="Close" /></Pressable></View>
        <FlatList data={post.comments} keyExtractor={c => c.id} style={s.grow}
          ListEmptyComponent={<Text style={s.empty}>No comments yet. Be the first.</Text>}
          renderItem={({ item }) => <View style={s.comment}><Avatar label="Y" size={32} /><View style={s.grow}><Text style={s.dim}>You · {new Date(item.at).toLocaleString()}</Text><Text style={s.body}>{item.text}</Text></View></View>} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.composer}>
            <TextInput style={[s.input, s.grow]} value={draft} onChangeText={setDraft} placeholder="Add a comment" placeholderTextColor="#789" onSubmitEditing={send} returnKeyType="send" />
            <Button title="Post" onPress={send} on={!!draft.trim()} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function Edit({ post, onClose, onSave }: { post: Post; onClose: () => void; onSave: Props['onSave'] }) {
  const [title, setTitle] = useState(post.title);
  const [text, setText] = useState(post.text);
  const [picked, setPicked] = useState<{ uri: string; video: boolean }>();
  const [busy, setBusy] = useState(false);
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'] });
    if (!r.canceled) setPicked({ uri: r.assets[0].uri, video: r.assets[0].type === 'video' });
  };
  const save = async () => {
    setBusy(true);
    const patch: Patch = { title: title.trim(), text: text.trim() };
    if (picked) {
      patch.media = await saveMedia(picked.uri);
      patch.kind = (picked.video ? (post.kind === 'short' ? 'short' : 'video') : 'image') as Kind;
      await deleteMedia(post.media);
    }
    onSave(post.id, patch); setBusy(false); onClose();
  };
  const shown = picked ? picked.uri : mediaUri(post.media);
  const isVideo = picked ? picked.video : post.kind === 'video' || post.kind === 'short';
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.sheet}>
        <View style={s.sheetHead}><Text style={s.sheetTitle}>Edit post</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Icon name="Close" /></Pressable></View>
        <View style={s.form}>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor="#789" />
          <TextInput style={[s.input, { minHeight: 90 }]} multiline value={text} onChangeText={setText} placeholder="Description" placeholderTextColor="#789" />
          {shown && (isVideo ? <Clip key={shown} uri={shown} height={180} /> : <Image source={{ uri: shown }} style={s.image} />)}
          <Button title={shown ? 'Replace photo or video' : 'Add photo or video'} onPress={pick} on={false} />
          <Button title={busy ? 'Saving…' : 'Save changes'} onPress={save} on={!busy} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  post: { marginBottom: 14, backgroundColor: C.card }, grow: { flex: 1 },
  image: { width: '100%', height: 260 }, meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 12 },
  headline: { color: C.text, fontSize: 16, fontWeight: '700' }, body: { color: C.text, fontSize: 14, marginTop: 2 }, dim: { color: C.dim, fontSize: 12, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.surface, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 }, statOn: { backgroundColor: C.mint },
  statText: { color: C.text, fontWeight: '700', fontSize: 13 },
  sheet: { flex: 1, backgroundColor: C.bg }, sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  sheetTitle: { color: C.text, fontSize: 18, fontWeight: '800' }, empty: { color: C.dim, textAlign: 'center', padding: 24 },
  comment: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  composer: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.surface },
  input: { color: C.text, backgroundColor: C.surface, borderRadius: 10, padding: 12 }, form: { padding: 16, gap: 12 },
});
