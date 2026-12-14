import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { request } from '../services/session';
import { Action, Button } from '../components/ui';
import {
  palette as p,
  radius,
  social,
  spacing,
  typography,
} from '../components/theme';
import { VideoGrid, type GridItem } from '../screens/VideoGrid';
import {
  RoundAction,
  SocialTabs,
  SurfaceHeader,
  SurfaceState,
} from './Surface';

export function ProfileTools({
  close,
  actions,
}: {
  close: () => void;
  actions: { label: string; detail: string; run: () => void }[];
}) {
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <View style={s.scrim}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fermer les outils du profil"
          onPress={close}
          style={s.dismiss}
        />
        <SafeAreaView style={s.sheet}>
          <SurfaceHeader title="Votre espace">
            <RoundAction
              label="Fermer les outils"
              icon="close"
              onPress={close}
            />
          </SurfaceHeader>
          <ScrollView>
            {actions.map(item => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => {
                  close();
                  item.run();
                }}
                style={s.action}
              >
                <Text style={s.actionLabel}>{item.label}</Text>
                <Text style={s.secondary}>{item.detail}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
export function PrivateCollections({ close }: { close: () => void }) {
  const [items, setItems] = useState<{ id: string; name: string }[] | null>(
      null,
    ),
    [selected, setSelected] = useState<{
      id: string;
      name: string;
      items: GridItem[];
    } | null>(null),
    [name, setName] = useState(''),
    [rename, setRename] = useState(''),
    [favorites, setFavorites] = useState<GridItem[] | null>(null),
    [detailLoading, setDetailLoading] = useState(false),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void request('/me/collections')
      .then(rows => {
        if (active) setItems(rows as NonNullable<typeof items>);
      })
      .catch(e => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  async function openCollection(id: string) {
    setDetailLoading(true);
    setError('');
    try {
      const collection = (await request(
        `/me/collections/${id}`,
      )) as NonNullable<typeof selected>;
      setSelected(collection);
      setRename(collection.name);
      setFavorites(null);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : 'Collection indisponible.',
      );
    } finally {
      setDetailLoading(false);
    }
  }
  async function changeMembership(videoId: string, method: 'PUT' | 'DELETE') {
    if (!selected) return;
    await request(
      `/me/collections/${selected.id}/videos/${videoId}`,
      'api',
      method,
    );
    await openCollection(selected.id);
  }
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.screen}>
        <SurfaceHeader title={selected?.name || 'Collections privées'}>
          <RoundAction
            label="Fermer les collections"
            icon="close"
            onPress={close}
          />
        </SurfaceHeader>
        <ScrollView keyboardShouldPersistTaps="handled">
          {selected ? (
            <>
              <Button
                secondary
                title="Toutes mes collections"
                onPress={() => setSelected(null)}
              />
              <View style={s.form}>
                <TextInput
                  accessibilityLabel="Nom de la collection"
                  value={rename}
                  onChangeText={setRename}
                  maxLength={80}
                  style={s.input}
                />
                {rename.trim() !== selected.name && (
                  <Action
                    title="Renommer la collection"
                    work={async () => {
                      if (!rename.trim())
                        throw new Error('Donnez un nom à votre collection.');
                      await request(
                        `/me/collections/${selected.id}`,
                        'api',
                        'PATCH',
                        { name: rename.trim() },
                      );
                      await openCollection(selected.id);
                      setAttempt(value => value + 1);
                    }}
                  />
                )}
                <Action
                  title="Ajouter depuis mes favoris"
                  secondary
                  work={async () => {
                    const library = (await request(
                      '/me/library?tab=favorites',
                    )) as { items: GridItem[] };
                    setFavorites(
                      library.items.filter(
                        item =>
                          !selected.items.some(video => video.id === item.id),
                      ),
                    );
                    return false;
                  }}
                />
                {favorites &&
                  (favorites.length ? (
                    favorites.map(item => (
                      <Action
                        key={item.id}
                        title={`Ajouter ${item.title}`}
                        secondary
                        work={() => changeMembership(item.id, 'PUT')}
                      />
                    ))
                  ) : (
                    <Text style={s.secondary}>
                      Aucun autre favori à ajouter.
                    </Text>
                  ))}
              </View>
              <VideoGrid items={selected.items} signedIn />
              {!selected.items.length && (
                <SurfaceState
                  title="Cette collection est vide"
                  detail="Les vidéos que vous avez rassemblées dans cette collection apparaîtront ici."
                />
              )}
              <View style={s.form}>
                {selected.items.map(item => (
                  <Action
                    key={item.id}
                    title={`Retirer ${item.title}`}
                    secondary
                    work={() => changeMembership(item.id, 'DELETE')}
                  />
                ))}
                <Button
                  title="Supprimer la collection"
                  secondary
                  onPress={() =>
                    Alert.alert(
                      'Supprimer la collection ?',
                      'Les vidéos et vos favoris restent disponibles.',
                      [
                        { text: 'Annuler', style: 'cancel' },
                        {
                          text: 'Supprimer',
                          style: 'destructive',
                          onPress: () => {
                            void request(
                              `/me/collections/${selected.id}`,
                              'api',
                              'DELETE',
                            )
                              .then(() => {
                                setSelected(null);
                                setAttempt(value => value + 1);
                                setError('');
                              })
                              .catch(failure => setError(failure.message));
                          },
                        },
                      ],
                    )
                  }
                />
              </View>
            </>
          ) : (
            <>
              <View style={s.form}>
                <Text style={s.secondary}>
                  Vous seul pouvez voir ces collections.
                </Text>
                <TextInput
                  accessibilityLabel="Nom de la nouvelle collection"
                  placeholder="Une nouvelle collection"
                  placeholderTextColor={p.secondary}
                  value={name}
                  onChangeText={setName}
                  maxLength={80}
                  style={s.input}
                />
                <Action
                  title="Créer la collection"
                  work={async () => {
                    if (!name.trim())
                      throw new Error('Donnez un nom à votre collection.');
                    await request('/me/collections', 'api', 'POST', {
                      name: name.trim(),
                    });
                    setName('');
                    setAttempt(v => v + 1);
                  }}
                />
              </View>
              {items?.map(item => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={'Ouvrir ' + item.name}
                  disabled={detailLoading}
                  onPress={() => void openCollection(item.id)}
                  style={s.action}
                >
                  <Text style={s.actionLabel}>{item.name}</Text>
                  <Text style={s.secondary}>Collection privée</Text>
                </Pressable>
              ))}
              {!items?.length && !error && (
                <SurfaceState
                  loading={!items}
                  title={
                    items
                      ? 'Regroupez vos vidéos préférées'
                      : 'Chargement des collections…'
                  }
                />
              )}
            </>
          )}
          {detailLoading && (
            <SurfaceState title="Chargement de la collection…" loading />
          )}
          {!!error && (
            <SurfaceState
              title="Collections indisponibles"
              detail={error}
              retry={() => {
                setError('');
                if (selected) void openCollection(selected.id);
                else setAttempt(v => v + 1);
              }}
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function ProfilePins({
  pinned,
  close,
  changed,
}: {
  pinned: GridItem[];
  close: () => void;
  changed: () => void;
}) {
  const [videos, setVideos] = useState<GridItem[] | null>(null);
  const [selected, setSelected] = useState<GridItem | null>(null);
  const [position, setPosition] = useState<'1' | '2' | '3'>('1');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void request('/me/library?tab=videos')
      .then(value => {
        if (active)
          setVideos(
            (value as { items: GridItem[] }).items.filter(
              item => item.status === 'published',
            ),
          );
      })
      .catch(failure => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  async function save(rank: number | null) {
    if (!selected) return;
    await request(`/videos/${selected.id}/pin`, 'api', 'PUT', { rank });
    changed();
    close();
  }
  const occupied = pinned.find(item => item.pinnedRank === Number(position));

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.screen}>
        <SurfaceHeader title="Publications épinglées">
          <RoundAction
            label="Fermer les épingles"
            icon="close"
            onPress={close}
          />
        </SurfaceHeader>
        <ScrollView>
          {selected ? (
            <View style={s.form}>
              <Button
                secondary
                title="Toutes les publications"
                onPress={() => setSelected(null)}
              />
              <Text style={s.actionLabel}>{selected.title}</Text>
              <SocialTabs
                value={position}
                onChange={setPosition}
                items={[
                  { key: '1', label: 'Position 1' },
                  { key: '2', label: 'Position 2' },
                  { key: '3', label: 'Position 3' },
                ]}
              />
              {!!occupied && (
                <Text style={s.secondary}>
                  Épingle actuelle · {occupied.title}
                </Text>
              )}
              <Action
                title={
                  occupied && occupied.id !== selected.id
                    ? 'Remplacer cette épingle'
                    : 'Épingler la publication'
                }
                work={() => save(Number(position))}
              />
              {pinned.some(item => item.id === selected.id) && (
                <Action title="Retirer l’épingle" work={() => save(null)} />
              )}
            </View>
          ) : error ? (
            <SurfaceState
              title="Publications indisponibles"
              detail={error}
              retry={() => {
                setError('');
                setAttempt(value => value + 1);
              }}
            />
          ) : videos?.length ? (
            videos.map(item => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={s.action}
                onPress={() => {
                  const rank =
                    item.pinnedRank ||
                    [1, 2, 3].find(
                      value =>
                        !pinned.some(video => video.pinnedRank === value),
                    ) ||
                    1;
                  setPosition(String(rank) as typeof position);
                  setSelected(item);
                }}
              >
                <Text style={s.actionLabel}>{item.title}</Text>
                <Text style={s.secondary}>
                  {item.pinnedRank
                    ? `Épinglée en position ${item.pinnedRank}`
                    : 'Choisir une position'}
                </Text>
              </Pressable>
            ))
          ) : (
            <SurfaceState
              loading={!videos}
              title={
                videos
                  ? 'Aucune publication à épingler'
                  : 'Chargement des publications…'
              }
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  scrim: { flex: 1, backgroundColor: '#0009', justifyContent: 'flex-end' },
  dismiss: { flex: 1 },
  sheet: {
    backgroundColor: p.surface,
    maxHeight: '90%',
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    paddingBottom: spacing.md,
  },
  action: {
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.md,
    gap: spacing.xs,
    minHeight: 64,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: social.divider,
  },
  actionLabel: { color: p.text, ...typography.body, fontWeight: '600' },
  secondary: { color: p.secondary, ...typography.caption },
  form: { padding: social.gutter, gap: spacing.md },
  input: {
    backgroundColor: p.raised,
    color: p.text,
    padding: spacing.md,
    borderRadius: radius.control,
    minHeight: 48,
  },
});
