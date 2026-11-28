import { useEffect, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Avatar, C, Icon } from './ui';
import { Story } from './types';
import { mediaUri } from './storage';

export function StoryShelf({ stories, onAdd, onOpen }: { stories: Story[]; onAdd: () => void; onOpen: () => void }) {
  return (
    <FlatList horizontal showsHorizontalScrollIndicator={false} style={s.shelf} contentContainerStyle={s.shelfInner}
      data={[{ id: 'add' }, ...(stories.length ? [{ id: 'mine' }] : [])]} keyExtractor={i => i.id}
      renderItem={({ item }) => item.id === 'add' ? (
        <Pressable style={s.item} onPress={onAdd} accessibilityLabel="Add story">
          <View style={s.addRing}><Icon name="Plus" color={C.mint} size={30} width={2.2} /></View>
          <Text style={s.label}>Add story</Text>
        </Pressable>
      ) : (
        <Pressable style={s.item} onPress={onOpen} accessibilityLabel="Your story">
          <View style={s.ring}><Avatar label="Y" size={58} /></View>
          <Text style={s.label}>Your story</Text>
        </Pressable>
      )} />
  );
}

function StoryVideo({ uri, onEnd }: { uri: string; onEnd: () => void }) {
  const player = useVideoPlayer(uri, p => { p.loop = false; p.play(); });
  useEffect(() => {
    const sub = player.addListener('playToEnd', onEnd);
    const cap = setTimeout(onEnd, 60000);
    return () => { sub.remove(); clearTimeout(cap); };
  }, [player, onEnd]);
  return <VideoView player={player} nativeControls={false} contentFit="contain" style={s.full} />;
}

export function StoryViewer({ stories, onClose, onDelete }: { stories: Story[]; onClose: () => void; onDelete: (id: string) => void }) {
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const st = stories[Math.min(i, stories.length - 1)];
  const next = () => (i + 1 < stories.length ? setI(i + 1) : onClose());
  const prev = () => setI(Math.max(0, i - 1));
  useEffect(() => {
    if (!st || st.video) return;
    const t = setTimeout(next, 5000);
    return () => clearTimeout(t);
  }, [i, st?.id]);
  if (!st) return null;
  const uri = mediaUri(st.media)!;
  const del = () => Alert.alert('Delete this story?', undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { if (stories.length === 1) onClose(); else setI(Math.min(i, stories.length - 2)); onDelete(st.id); } },
  ]);
  return (
    <Modal animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={s.viewer}>
        {st.video ? <StoryVideo key={st.id} uri={uri} onEnd={next} /> : <Image source={{ uri }} style={s.full} resizeMode="contain" />}
        <Pressable style={[s.zone, { left: 0, width: width * 0.35 }]} onPress={prev} accessibilityLabel="Previous" />
        <Pressable style={[s.zone, { right: 0, width: width * 0.65 }]} onPress={next} accessibilityLabel="Next" />
        <View style={s.top} pointerEvents="box-none">
          <View style={s.bars}>{stories.map((x, k) => <View key={x.id} style={[s.bar, k <= i && s.barOn]} />)}</View>
          <View style={s.topRow}>
            <Avatar label="Y" size={34} /><Text style={s.name}>You · {new Date(st.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={del} hitSlop={12} accessibilityLabel="Delete story"><Icon name="Trash" /></Pressable>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Icon name="Close" /></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  shelf: { flexGrow: 0 }, shelfInner: { paddingHorizontal: 12, paddingBottom: 10, gap: 14 },
  item: { alignItems: 'center', width: 76, gap: 6 }, label: { color: C.text, fontSize: 12 },
  ring: { width: 72, height: 72, borderRadius: 26, borderWidth: 3, borderColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  addRing: { width: 72, height: 72, borderRadius: 26, borderWidth: 2, borderStyle: 'dashed', borderColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: '#000' }, full: { flex: 1, width: '100%' }, zone: { position: 'absolute', top: 120, bottom: 0 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 54, paddingHorizontal: 12, gap: 10 },
  bars: { flexDirection: 'row', gap: 4 }, bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' }, barOn: { backgroundColor: '#fff' },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 }, name: { color: '#fff', fontWeight: '700' },
});
