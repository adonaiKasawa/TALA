import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { request } from '../services/session';
import { Button } from '../components/ui';
import { palette as p } from '../components/theme';
import { useFeedback } from '../components/Toast';
import {
  categoryLabels,
  notificationText,
  type NotificationPage,
  type Preference,
  type Settings,
} from './types';
import { disablePush, enablePush } from './push';

export type ActivityTarget = {
  video: { id: string; kind: string } | null;
  actor: { username: string } | null;
};
export function NotificationsScreen({
  onOpen,
  changed,
  initialId,
  search = '',
  kind = '',
  unreadOnly = false,
  embedded = false,
}: {
  onOpen: (target: ActivityTarget) => void;
  changed: () => void;
  initialId?: string;
  search?: string;
  kind?: string;
  unreadOnly?: boolean;
  embedded?: boolean;
}) {
  const [page, setPage] = useState<NotificationPage | null>(null),
    [settings, setSettings] = useState<Settings | null>(null);
  const [preferences, setPreferences] = useState(false),
    [unread, setUnread] = useState(false),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const [, feedback] = useFeedback(5000, 'success');
  const pending = useRef(false),
    version = useRef(0),
    initialOpened = useRef(false);
  const invalidate = useCallback(() => {
    version.current++;
  }, []);
  const load = useCallback(
    async (cursor?: string) => {
      const current = ++version.current;
      try {
        const params = new URLSearchParams({
          ...(cursor ? { cursor } : {}),
          ...(search.trim() ? { q: search.trim() } : {}),
          ...(kind ? { kind } : {}),
          ...(unreadOnly ? { unreadOnly: 'true' } : {}),
        }).toString();
        const result = (await request(
          '/me/notifications' + (params ? '?' + params : ''),
        )) as NotificationPage;
        if (current !== version.current) return;
        setPage(previous =>
          cursor && previous
            ? {
                ...result,
                items: [
                  ...previous.items,
                  ...result.items.filter(
                    item => !previous.items.some(old => old.id === item.id),
                  ),
                ],
              }
            : result,
        );
        setError('');
      } catch (failure) {
        if (current === version.current) setError((failure as Error).message);
      } finally {
        if (current === version.current) setLoading(false);
      }
    },
    [search, kind, unreadOnly],
  );
  const open = useCallback(
    async (id: string) => {
      try {
        const target = (await request(
          '/me/notifications/' + id,
        )) as ActivityTarget;
        await request('/me/notifications/' + id + '/read', 'api', 'PUT');
        changed();
        if (target.video || target.actor) onOpen(target);
        else {
          feedback('Votre activité a été marquée comme lue.');
          await load();
        }
      } catch (failure) {
        setError((failure as Error).message);
      }
    },
    [onOpen, changed, feedback, load],
  );
  useEffect(() => {
    void load();
    let alive = true;
    void request('/me/notification-settings')
      .then(value => {
        if (alive) setSettings(value as Settings);
      })
      .catch(failure => {
        if (alive) setError(failure.message);
      });
    const refresh = () => {
      if (AppState.currentState === 'active') void load();
    };
    const timer = setInterval(refresh, 30000),
      sub = AppState.addEventListener('change', refresh);
    return () => {
      alive = false;
      invalidate();
      clearInterval(timer);
      sub.remove();
    };
  }, [load, invalidate]);
  useEffect(() => {
    if (initialId && !initialOpened.current) {
      initialOpened.current = true;
      void open(initialId);
    }
  }, [initialId, open]);
  async function run(work: () => Promise<unknown>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function configure(item: Preference) {
    const previous = settings;
    setSettings(
      current =>
        current && {
          ...current,
          items: current.items.map(value =>
            value.kind === item.kind ? item : value,
          ),
        },
    );
    try {
      setSettings(
        (await request('/me/notification-settings', 'api', 'PUT', {
          items: [item],
        })) as Settings,
      );
    } catch (failure) {
      setSettings(previous);
      throw failure;
    }
  }
  const rows =
    page?.items.filter(item => (!unread && !unreadOnly) || !item.readAt) || [];
  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={rows}
      keyExtractor={item => item.id}
      refreshing={loading}
      onRefresh={() => {
        setLoading(true);
        void load();
      }}
      ListHeaderComponent={
        <>
          <View style={s.heading}>
            <View style={s.grow}>
              <Text style={s.title}>
                {embedded ? 'Activités' : 'Votre activité'}
              </Text>
              <Text style={s.muted}>
                {page?.unread
                  ? page.unread + ' non lue(s)'
                  : 'Vos échanges, au même endroit.'}
              </Text>
            </View>
            <Button
              title="Préférences"
              secondary
              onPress={() => setPreferences(value => !value)}
            />
          </View>
          {!!error && (
            <Text style={s.error} accessibilityRole="alert">
              {error}
            </Text>
          )}
          {preferences && (
            <View style={s.panel}>
              <Text style={s.subtitle}>Ce que vous souhaitez recevoir</Text>
              {settings?.items.map(item => (
                <View key={item.kind} style={s.category}>
                  <Text style={s.text}>{categoryLabels[item.kind]}</Text>
                  {(['inApp', 'push'] as const).map(channel => (
                    <View key={channel} style={s.setting}>
                      <Text style={s.muted}>
                        {channel === 'inApp'
                          ? 'Dans TALA'
                          : 'Sur mes appareils activés'}
                      </Text>
                      <Switch
                        accessibilityLabel={
                          categoryLabels[item.kind] +
                          (channel === 'inApp'
                            ? ' dans TALA'
                            : ' sur mes appareils')
                        }
                        disabled={busy}
                        value={item[channel]}
                        trackColor={{ false: p.border, true: '#b97734' }}
                        thumbColor={p.accent}
                        onValueChange={value =>
                          void run(() =>
                            configure({ ...item, [channel]: value }),
                          )
                        }
                      />
                    </View>
                  ))}
                </View>
              ))}
              <Button
                title="Activer sur cet appareil"
                disabled={busy || !settings?.push.fcm}
                onPress={() =>
                  void run(async () => {
                    await enablePush();
                    feedback('Notifications activées sur cet appareil.');
                  })
                }
              />
              {!settings?.push.fcm && (
                <Text style={s.muted}>
                  Les notifications sur cet appareil ne sont pas encore
                  disponibles. Votre activité reste accessible ici.
                </Text>
              )}
              <Button
                title="Désactiver sur cet appareil"
                secondary
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    await disablePush();
                    feedback('Notifications désactivées sur cet appareil.');
                  })
                }
              />
              <Button
                title="Désactiver sur tous mes appareils"
                secondary
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    await request('/me/push-devices', 'api', 'DELETE');
                    await disablePush();
                    setSettings(
                      (await request('/me/notification-settings')) as Settings,
                    );
                    feedback(
                      'Notifications désactivées sur tous vos appareils.',
                    );
                  })
                }
              />
            </View>
          )}
          <View style={s.filters}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: !unread }}
              onPress={() => setUnread(false)}
              style={[s.pill, !unread && s.selected]}
            >
              <Text style={s.text}>Tout</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: unread }}
              onPress={() => setUnread(true)}
              style={[s.pill, unread && s.selected]}
            >
              <Text style={s.text}>Non lues</Text>
            </Pressable>
          </View>
          <Button
            title="Tout marquer comme lu"
            secondary
            disabled={busy || !page?.unread}
            onPress={() =>
              void run(async () => {
                await request('/me/notifications/read', 'api', 'PUT');
                changed();
                await load();
              })
            }
          />
        </>
      }
      renderItem={({ item }) => (
        <View style={[s.row, !item.readAt && s.unread]}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void open(item.id)}
            style={s.item}
          >
            {item.actor?.avatarUrl ? (
              <Image source={{ uri: item.actor.avatarUrl }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.initial]}>
                <Text style={s.initialText}>
                  {item.actor?.displayName?.[0]?.toUpperCase() || 'T'}
                </Text>
              </View>
            )}
            <View style={s.grow}>
              <Text style={s.text}>
                <Text style={s.name}>
                  {item.actor?.displayName || item.actor?.username}{' '}
                </Text>
                {notificationText(item)}
              </Text>
              {!!item.video && (
                <Text style={s.muted} numberOfLines={2}>
                  {item.video.title}
                </Text>
              )}
              <Text style={s.date}>
                {new Date(item.createdAt).toLocaleString('fr-FR')}
              </Text>
            </View>
            {!item.readAt && (
              <View style={s.dot} accessibilityLabel="Non lue" />
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Supprimer la notification"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                await request('/me/notifications/' + item.id, 'api', 'DELETE');
                changed();
                await load();
              })
            }
            style={s.remove}
          >
            <Text style={s.muted}>×</Text>
          </Pressable>
        </View>
      )}
      ListEmptyComponent={
        !loading ? (
          <View style={s.empty}>
            <Text style={s.subtitle}>
              {unread
                ? (page?.unread || 0) > 0
                  ? 'Consultez vos notifications précédentes.'
                  : 'Vous êtes à jour.'
                : 'Votre histoire continue ici.'}
            </Text>
            <Text style={s.muted}>
              Les commentaires, mentions et abonnements apparaîtront ici.
            </Text>
            {!!error && (
              <Button title="Réessayer" secondary onPress={() => void load()} />
            )}
          </View>
        ) : (
          <Text style={s.muted}>Chargement de votre activité…</Text>
        )
      }
      ListFooterComponent={
        page?.nextCursor ? (
          <Button
            title="Voir les notifications précédentes"
            secondary
            disabled={loading}
            onPress={() => void load(page.nextCursor!)}
          />
        ) : undefined
      }
    />
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  content: { padding: 16, paddingBottom: 40 },
  heading: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingVertical: 14,
  },
  grow: { flex: 1 },
  title: { color: p.text, fontSize: 27, fontWeight: '800' },
  subtitle: { color: p.text, fontSize: 18, fontWeight: '700' },
  text: { color: p.text, fontSize: 14, lineHeight: 21 },
  muted: { color: p.secondary, fontSize: 13, lineHeight: 19 },
  name: { fontWeight: '700' },
  date: { color: p.secondary, fontSize: 11, marginTop: 6 },
  error: { color: p.danger, paddingVertical: 12 },
  panel: { backgroundColor: p.surface, borderRadius: 18, padding: 16, gap: 10 },
  category: {
    borderBottomWidth: 1,
    borderColor: p.border,
    paddingVertical: 12,
  },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  filters: { flexDirection: 'row', gap: 8, paddingVertical: 14 },
  pill: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: p.surface,
  },
  selected: { borderWidth: 1, borderColor: p.accent },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderColor: p.border },
  unread: { backgroundColor: '#201c14' },
  item: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 16,
    paddingLeft: 8,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: p.raised,
  },
  initial: { justifyContent: 'center', alignItems: 'center' },
  initialText: { fontSize: 18, color: p.accent, fontWeight: '700' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: p.accent },
  remove: {
    width: 44,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { paddingVertical: 48, gap: 12 },
});
