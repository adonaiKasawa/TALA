import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { request } from '../services/session';
import { Button } from '../components/ui';
import { palette as p } from '../components/theme';
import { useReducedMotion } from '../components/useReducedMotion';
export type SharedVideo = { id: string; title: string; kind: string };
export function VideoPicker({
  choose,
  close,
}: {
  choose: (video: SharedVideo) => void;
  close: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [query, setQuery] = useState(''),
    [kind, setKind] = useState('short');
  const [items, setItems] = useState<SharedVideo[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    setItems([]);
    setError('');
    setLoading(true);
    const timer = setTimeout(() => {
      const search = query.trim().length >= 2;
      request(
        search
          ? '/search?q=' + encodeURIComponent(query.trim())
          : '/feed?kind=' + kind,
      )
        .then(value => {
          if (alive) {
            const page = value as {
              videos?: SharedVideo[];
              items?: SharedVideo[];
            };
            setItems((search ? page.videos : page.items) || []);
          }
        })
        .catch(failure => {
          if (alive) setError(failure.message);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, kind]);
  return (
    <Modal
      onRequestClose={close}
      animationType={reducedMotion ? 'none' : 'slide'}
    >
      <SafeAreaView style={s.page}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>
            Partager une vidéo
          </Text>
          <Button title="Fermer" secondary onPress={close} />
        </View>
        <TextInput
          accessibilityLabel="Rechercher une vidéo à partager"
          value={query}
          onChangeText={setQuery}
          placeholder="Rechercher une vidéo"
          placeholderTextColor={p.secondary}
          style={s.input}
          maxLength={80}
        />
        {!query.trim() && (
          <View style={s.header}>
            {[
              ['short', 'Shorts'],
              ['long', 'Vidéos longues'],
            ].map(([value, label]) => (
              <Button
                key={value}
                title={label}
                secondary
                selected={kind === value}
                onPress={() => setKind(value)}
              />
            ))}
          </View>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={s.note}>
              {loading
                ? 'Recherche…'
                : error
                ? ''
                : 'Aucune vidéo disponible. Essayez une autre recherche.'}
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Joindre « ' + item.title + ' »'}
              style={s.row}
              onPress={() => choose(item)}
            >
              <Text style={s.text}>{item.title}</Text>
              <Text style={s.note}>
                {item.kind === 'long' ? 'Vidéo longue' : 'Short'}
              </Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: p.background, paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingTop: 12,
  },
  title: { color: p.text, fontSize: 22, fontWeight: '700', flex: 1 },
  input: {
    color: p.text,
    backgroundColor: p.surface,
    padding: 14,
    borderRadius: 10,
    minHeight: 48,
  },
  row: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: p.border,
    gap: 4,
  },
  text: { color: p.text, fontSize: 16 },
  note: { color: p.secondary, fontSize: 13, paddingVertical: 8 },
  error: { color: p.danger, paddingVertical: 8 },
});
