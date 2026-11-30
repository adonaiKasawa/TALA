import React, { useState } from 'react';
import { Alert, Image, PixelRatio, Pressable, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { stickerLicense } from './sticker-license';
import { stickerCatalog, stickerSources } from './sticker-catalog';
import { OptionRail } from './OptionRail';
export function StickerPicker({ add }: { add: (id: string) => void }) {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(240, window.width - 32));
  const columns = width >= 360 ? 6 : 5;
  // Round down to physical pixels so Yoga does not wrap the last column
  // on fractional Android densities (for example 2.625 at 411 dp).
  const cell = Math.floor((width - (columns - 1) * 6) / columns * PixelRatio.get()) / PixelRatio.get();
  const [category, setCategory] = useState('Tous'), [query, setQuery] = useState('');
  const categories = ['Tous', ...new Set(stickerCatalog.map(item => item.category))];
  const items = stickerCatalog.filter(item => (category === 'Tous' || item.category === category) && (item.label + ' ' + item.category).toLowerCase().includes(query.toLowerCase()));
  return <View style={{ gap: 12 }}>
    <TextInput accessibilityLabel="Rechercher un sticker" placeholder="Rechercher un sticker…" placeholderTextColor="#9c9ca0" value={query} onChangeText={setQuery} style={{ color: '#fff', backgroundColor: '#292b30', borderRadius: 12, minHeight: 44, paddingHorizontal: 14 }} />
    <OptionRail label={`${stickerCatalog.length} stickers`}>
      {categories.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === category }} onPress={() => setCategory(value)} style={{ minHeight: 44, padding: 12 }}><Text style={{ color: value === category ? '#ffc64b' : '#fff' }}>{value}</Text></Pressable>)}
    </OptionRail>
    <View testID="sticker-grid" accessibilityLabel={`Catalogue de stickers, ${columns} colonnes`} onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{items.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={'Ajouter le sticker ' + item.label} onPress={() => add(item.id)} style={{ width: cell, height: cell, padding: 5, borderRadius: 12, backgroundColor: '#292b30' }}><Image source={stickerSources[item.id]} style={{ width: cell - 10, height: cell - 10 }} /></Pressable>)}</View>
    {!items.length && <Text style={{ color: '#ddd' }}>Aucun sticker trouvé. Essayez une autre catégorie.</Text>}
    <Pressable accessibilityRole="button" accessibilityLabel="Licence des stickers Fluent Emoji" onPress={() => Alert.alert('Fluent Emoji · Microsoft', stickerLicense)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: '#aaa', fontSize: 11 }}>Fluent Emoji · Microsoft · licence MIT ↗</Text></Pressable>
  </View>;
}
