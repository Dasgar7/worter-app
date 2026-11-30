import { useState } from 'react';
import { FlatList, Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { C, Icon } from './ui';
import { COUNTRIES, Country } from './countries';

export function CountryPicker({ onPick, onClose }: { onPick: (c: Country) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase().replace('+', '');
  const list = !term ? COUNTRIES : COUNTRIES.filter(c => /^\d+$/.test(term) ? c.code.startsWith(term) : c.name.toLowerCase().includes(term));
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={s.sheet}>
        <View style={s.head}><Text style={s.title}>Choose country</Text><Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Icon name="Close" /></Pressable></View>
        <TextInput style={s.search} value={q} onChangeText={setQ} placeholder="Search name or code" placeholderTextColor="#789" autoCorrect={false} />
        <FlatList data={list} keyExtractor={c => c.iso} keyboardShouldPersistTaps="handled" initialNumToRender={20}
          renderItem={({ item }) => <Pressable style={s.row} onPress={() => onPick(item)}><Text style={s.flag}>{item.flag}</Text><Text style={s.name}>{item.name}</Text><Text style={s.code}>+{item.code}</Text></Pressable>} />
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.bg }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  title: { color: C.text, fontSize: 18, fontWeight: '800' }, search: { color: C.text, backgroundColor: C.surface, borderRadius: 12, padding: 12, marginHorizontal: 16, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }, flag: { fontSize: 26 },
  name: { flex: 1, color: C.text, fontSize: 16 }, code: { color: C.mint, fontWeight: '700' },
});
