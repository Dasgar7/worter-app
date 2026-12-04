import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useVideoPlayer, VideoView } from 'expo-video';

export const C = { bg: '#000000', card: '#121212', surface: '#1c1c1c', mint: '#22c55e', dim: '#a8a8a8', text: '#f5f5f5', ink: '#052e16', danger: '#ff6b6b' };
export const ICONS = {
  Home: 'M3 11 L12 4 L21 11 M6 10 V20 H18 V10 M10 20 V15 H14 V20',
  Shorts: 'M9 3 H15 Q19 3 19 7 V17 Q19 21 15 21 H9 Q5 21 5 17 V7 Q5 3 9 3 Z M10 8.5 L15 12 L10 15.5 Z',
  Create: 'M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z M12 8.5 V15.5 M8.5 12 H15.5',
  Chats: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z M8 9 H16 M8 12.5 H13',
  Profile: 'M12 4 A4 4 0 1 1 11.9 4 Z M4 20 Q5 14.5 12 14.5 Q19 14.5 20 20',
  Search: 'M10.5 4 A6.5 6.5 0 1 1 10.4 4 Z M15.5 15.5 L21 21',
  Spark: 'M12 3 L14 10 L21 12 L14 14 L12 21 L10 14 L3 12 L10 10 Z',
  Like: 'M3.5 11 H7 V20 H3.5 Z M7 11 L11 4 Q13.8 4 13.4 7 L13 9.5 H19 Q21.3 9.5 20.8 12 L19.4 18 Q19 20 17 20 H7',
  Dislike: 'M3.5 13 H7 V4 H3.5 Z M7 13 L11 20 Q13.8 20 13.4 17 L13 14.5 H19 Q21.3 14.5 20.8 12 L19.4 6 Q19 4 17 4 H7',
  Comment: 'M4 5 H20 V16 H11 L6 20 V16 H4 Z',
  More: 'M12 5 L12 5.01 M12 12 L12 12.01 M12 19 L12 19.01',
  Close: 'M5 5 L19 19 M19 5 L5 19',
  Trash: 'M4 7 H20 M9 7 V4 H15 V7 M6 7 L7 20 H17 L18 7 M10 11 V16 M14 11 V16',
  Edit: 'M4 20 L5 15 L16 4 L20 8 L9 19 Z M14 6 L18 10',
  Eye: 'M2 12 Q6.5 5 12 5 Q17.5 5 22 12 Q17.5 19 12 19 Q6.5 19 2 12 Z M12 9 A3 3 0 1 1 11.9 9 Z',
  EyeOff: 'M2 12 Q6.5 5 12 5 Q17.5 5 22 12 Q17.5 19 12 19 Q6.5 19 2 12 Z M12 9 A3 3 0 1 1 11.9 9 Z M4 3 L20 21',
  Plus: 'M12 5 V19 M5 12 H19',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, color = C.text, size = 26, width = 1.8 }: { name: IconName; color?: string; size?: number; width?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" fill="none" /></Svg>;
}
export function Avatar({ label, size = 40 }: { label: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.36, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.ink, fontWeight: '900', fontSize: size * 0.42 }}>{label}</Text></View>;
}
export function Button({ title, onPress, on = true, danger }: { title: string; onPress: () => void; on?: boolean; danger?: boolean }) {
  return <Pressable onPress={onPress} style={[b.button, !on && b.off, danger && b.danger]}><Text style={on && !danger ? b.onText : b.offText}>{title}</Text></Pressable>;
}
export function Clip({ uri, height, play = false }: { uri: string; height: number; play?: boolean }) {
  const player = useVideoPlayer(uri, p => { p.loop = true; if (play) p.play(); });
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width: '100%', height, backgroundColor: '#000' }} />;
}
const b = StyleSheet.create({
  button: { backgroundColor: C.mint, borderRadius: 10, padding: 12, alignItems: 'center' }, off: { backgroundColor: C.surface },
  danger: { backgroundColor: '#3a1c22' }, onText: { color: C.ink, fontWeight: '700' }, offText: { color: C.text, fontWeight: '700' },
});
