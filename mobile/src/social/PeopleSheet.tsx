import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { feedRequest } from '../feed/api';
import {
  palette as p,
  social,
  spacing,
  touch,
  typography,
} from '../components/theme';
import { RoundAction, SurfaceHeader, SurfaceState } from './Surface';
type Person = { id?: string; username: string; displayName: string };

export function PeopleSheet({
  username,
  kind,
  signedIn,
  close,
  onFollowersChange,
}: {
  username: string;
  kind: 'followers' | 'following' | 'requests';
  signedIn: boolean;
  close: () => void;
  onFollowersChange?: () => void;
}) {
  const [items, setItems] = useState<Person[] | null>(null),
    [error, setError] = useState(''),
    [actionError, setActionError] = useState(''),
    [busy, setBusy] = useState(false),
    [attempt, setAttempt] = useState(0);
  const requests = kind === 'requests';
  useEffect(() => {
    let active = true;
    const load = requests
      ? feedRequest<{ from: Person }[]>(signedIn, '/me/follow-requests').then(
          rows => rows.map(row => row.from),
        )
      : feedRequest<{ items: Person[] }>(
          signedIn,
          `/creators/${encodeURIComponent(username)}/${kind}`,
        ).then(page => page.items);
    void load
      .then(value => {
        if (active) {
          setItems(value);
          setError('');
        }
      })
      .catch(e => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [username, kind, requests, signedIn, attempt]);

  async function change(item: Person, accept?: boolean) {
    if (!item.id || busy) return;
    setBusy(true);
    setActionError('');
    try {
      if (accept === undefined) {
        await feedRequest(
          signedIn,
          `/me/followers/${encodeURIComponent(item.id)}`,
          'DELETE',
        );
      } else {
        await feedRequest(
          signedIn,
          `/me/follow-requests/${encodeURIComponent(item.id)}`,
          'PUT',
          { accept },
        );
      }
      setItems(
        previous => previous?.filter(person => person.id !== item.id) ?? null,
      );
      if (accept !== false) onFollowersChange?.();
    } catch (failure) {
      setActionError(
        failure instanceof Error
          ? failure.message
          : 'Action indisponible. Réessayez.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.screen}>
        <SurfaceHeader
          title={
            requests
              ? 'Demandes d’abonnement'
              : kind === 'followers'
              ? 'Abonnés'
              : 'Abonnements'
          }
        >
          <RoundAction icon="close" label="Fermer la liste" onPress={close} />
        </SurfaceHeader>
        <FlatList
          data={items || []}
          keyExtractor={item => item.username}
          ListHeaderComponent={
            actionError ? (
              <Text accessibilityRole="alert" style={s.error}>
                {actionError}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={
            <SurfaceState
              title={
                error
                  ? 'Liste indisponible'
                  : items
                  ? requests
                    ? 'Aucune demande en attente'
                    : 'Aucun profil à afficher'
                  : 'Chargement des profils…'
              }
              loading={!items && !error}
              detail={error || undefined}
              retry={error ? () => setAttempt(v => v + 1) : undefined}
            />
          }
          renderItem={({ item }) => (
            <View style={s.row}>
              <View style={s.avatar}>
                <Text style={s.initial}>{item.displayName.slice(0, 1)}</Text>
              </View>
              <View style={s.identity}>
                <Text style={s.name} numberOfLines={1}>
                  {item.displayName}
                </Text>
                <Text style={s.username} numberOfLines={1}>
                  @{item.username}
                </Text>
                {!!item.id && !!onFollowersChange && kind !== 'following' && (
                  <View style={s.actions}>
                    {requests ? (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Accepter ${item.displayName}`}
                          disabled={busy}
                          style={s.action}
                          onPress={() => void change(item, true)}
                        >
                          <Text style={s.actionText}>Accepter</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Refuser ${item.displayName}`}
                          disabled={busy}
                          style={s.action}
                          onPress={() => void change(item, false)}
                        >
                          <Text style={s.username}>Refuser</Text>
                        </Pressable>
                      </>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Retirer ${item.displayName}`}
                        disabled={busy}
                        style={s.action}
                        onPress={() =>
                          Alert.alert(
                            'Retirer cet abonné ?',
                            `@${item.username} ne vous suivra plus.`,
                            [
                              { text: 'Annuler', style: 'cancel' },
                              {
                                text: 'Retirer',
                                style: 'destructive',
                                onPress: () => void change(item),
                              },
                            ],
                          )
                        }
                      >
                        <Text style={s.actionText}>Retirer</Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  row: {
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  identity: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  action: {
    minHeight: touch.minimum,
    minWidth: touch.minimum,
    justifyContent: 'center',
  },
  actionText: { color: p.accent, ...typography.caption, fontWeight: '700' },
  error: {
    color: p.text,
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.md,
  },
  avatar: {
    width: social.avatarSmall,
    height: social.avatarSmall,
    borderRadius: social.avatarSmall / 2,
    backgroundColor: social.accentSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: p.accent, ...typography.heading },
  name: { color: p.text, ...typography.body, fontWeight: '600' },
  username: { color: p.secondary, ...typography.caption },
});
