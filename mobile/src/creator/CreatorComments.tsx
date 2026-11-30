import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, confirm } from '../components/ui';
import { palette as p } from '../components/theme';
import { request } from '../services/session';
type Comment = {
  id: string;
  text: string;
  parentId: string | null;
  pinned: boolean;
  restricted: boolean;
  own: boolean;
  createdAt: string;
  replies: number;
  video: { id: string; title: string };
  author: { username: string; displayName: string };
};
type Page = { items: Comment[]; nextCursor: string | null };
export function CreatorComments({ close }: { close: () => void }) {
  const [filter, setFilter] = useState('all'),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState('');
  const [page, setPage] = useState<Page | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const version = useRef(0),
    pending = useRef(false);
  const invalidate = useCallback(() => {
    version.current++;
  }, []);
  const load = useCallback(
    async (cursor?: string) => {
      const ticket = ++version.current;
      setLoading(true);
      try {
        const value = (await request(
          `/me/creator/comments?filter=${filter}&q=${encodeURIComponent(
            search,
          )}${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`,
        )) as Page;
        if (ticket !== version.current) return;
        setPage(old =>
          cursor && old
            ? {
                ...value,
                items: [
                  ...old.items,
                  ...value.items.filter(
                    item => !old.items.some(row => row.id === item.id),
                  ),
                ],
              }
            : value,
        );
        setError('');
      } catch (failure) {
        if (ticket === version.current) setError((failure as Error).message);
      } finally {
        if (ticket === version.current) setLoading(false);
      }
    },
    [filter, search],
  );
  useEffect(() => {
    setPage(null);
    load();
    return () => {
      invalidate();
    };
  }, [load, invalidate]);
  async function act(comment: Comment, action: 'pin' | 'delete' | 'restrict') {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    const ticket = version.current;
    try {
      if (
        action === 'delete' &&
        !(await confirm(
          'Supprimer ce commentaire ?',
          'Ses réponses seront également supprimées. Cette action est définitive.',
        ))
      )
        return;
      if (
        action === 'restrict' &&
        !(await confirm(
          comment.restricted
            ? 'Retirer la restriction ?'
            : 'Restreindre cet auteur ?',
          'Ce réglage concerne tous ses commentaires sur vos vidéos et vos conversations privées.',
        ))
      )
        return;
      if (action === 'restrict')
        await request(
          '/creators/' +
            encodeURIComponent(comment.author.username) +
            '/relations/restrict',
          'api',
          comment.restricted ? 'DELETE' : 'PUT',
        );
      else
        await request(
          '/me/creator/comments/' + comment.id,
          'api',
          action === 'delete' ? 'DELETE' : 'PUT',
          action === 'pin' ? { pinned: !comment.pinned } : undefined,
        );
      if (ticket !== version.current) return;
      setNotice(
        action === 'delete'
          ? 'Commentaire supprimé.'
          : 'Modification enregistrée.',
      );
      await load();
    } catch (failure) {
      if (ticket === version.current) setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal onRequestClose={close} presentationStyle="fullScreen">
      <SafeAreaView style={s.page}>
        <FlatList
          data={page?.items || []}
          keyExtractor={row => row.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
          ListHeaderComponent={
            <View style={s.header}>
              <Button
                secondary
                title="Retour à l’espace créateur"
                onPress={close}
              />
              <Text accessibilityRole="header" style={s.title}>
                Vos commentaires
              </Text>
              <Text style={s.note}>
                Gérez les échanges sous vos vidéos. Une épingle reste soumise
                aux règles de visibilité.
              </Text>
              <View style={s.actions}>
                {[
                  ['all', 'Tous'],
                  ['pinned', 'Épinglés'],
                  ['restricted', 'Auteurs restreints'],
                ].map(([value, label]) => (
                  <Button
                    key={value}
                    title={label}
                    secondary
                    selected={filter === value}
                    disabled={busy}
                    onPress={() => setFilter(value)}
                  />
                ))}
              </View>
              <TextInput
                accessibilityLabel="Rechercher dans les commentaires"
                style={s.input}
                value={query}
                maxLength={80}
                onChangeText={setQuery}
                onSubmitEditing={() => setSearch(query.trim())}
                placeholder="Rechercher un commentaire"
                placeholderTextColor={p.secondary}
              />
              <Button
                title="Rechercher les commentaires"
                secondary
                disabled={busy}
                onPress={() => setSearch(query.trim())}
              />
              {!!error && (
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
              )}
              {!!notice && (
                <Text accessibilityLiveRegion="polite" style={s.notice}>
                  {notice}
                </Text>
              )}
              <Button
                title="Actualiser les commentaires"
                secondary
                disabled={loading || busy}
                onPress={() => load()}
              />
            </View>
          }
          ListEmptyComponent={
            <Text style={s.note}>
              {loading
                ? 'Chargement…'
                : error
                ? ''
                : 'Aucun commentaire dans cette sélection.'}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={s.comment}>
              <Text style={s.note}>{item.video.title}</Text>
              <Text style={s.author}>@{item.author.username}</Text>
              <Text style={s.text}>{item.text}</Text>
              <Text style={s.note}>
                {item.parentId ? 'Réponse · ' : ''}
                {new Date(item.createdAt).toLocaleDateString('fr-FR')}
                {item.pinned ? ' · Épinglé' : ''}
                {item.restricted ? ' · Auteur restreint' : ''}
              </Text>
              <View style={s.actions}>
                <Button
                  secondary
                  title={item.pinned ? 'Désépingler' : 'Épingler'}
                  disabled={busy}
                  onPress={() => act(item, 'pin')}
                />
                <Button
                  secondary
                  danger
                  title="Supprimer le commentaire"
                  disabled={busy}
                  onPress={() => act(item, 'delete')}
                />
                {!item.own && (
                  <Button
                    secondary
                    title={
                      item.restricted
                        ? 'Retirer la restriction'
                        : 'Restreindre cet auteur'
                    }
                    disabled={busy}
                    onPress={() => act(item, 'restrict')}
                  />
                )}
              </View>
            </View>
          )}
          ListFooterComponent={
            page?.nextCursor ? (
              <Button
                title="Voir plus de commentaires"
                secondary
                disabled={loading || busy}
                onPress={() => load(page.nextCursor!)}
              />
            ) : undefined
          }
        />
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: p.background },
  content: { padding: 16, gap: 12 },
  header: { gap: 8 },
  title: { color: p.text, fontSize: 26, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: {
    color: p.text,
    padding: 14,
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: p.surface,
  },
  comment: {
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: p.border,
  },
  author: { color: p.text, fontWeight: '700' },
  text: { color: p.text, fontSize: 15, lineHeight: 22 },
  note: { color: p.secondary, fontSize: 13, lineHeight: 20 },
  error: { color: p.danger },
  notice: { color: p.accent },
});
