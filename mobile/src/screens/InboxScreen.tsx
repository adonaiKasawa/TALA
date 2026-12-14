import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { request } from '../services/session';
import {
  palette as p,
  radius,
  social,
  spacing,
  typography,
} from '../components/theme';
import { Icon } from '../components/Icon';
import { MessagesScreen } from './MessagesScreen';
import {
  NotificationsScreen,
  type ActivityTarget,
} from '../notifications/NotificationsScreen';
import {
  notificationText,
  type NotificationItem,
  type NotificationPage,
} from '../notifications/types';
import {
  RoundAction,
  SocialTabs,
  SurfaceHeader,
  SurfaceState,
  surfaceStyles,
} from '../social/Surface';
type Thread = {
  id: string;
  peer: { username: string; displayName: string; avatarUrl?: string | null };
  last: { text: string; createdAt: string } | null;
  unread: number;
  incomingRequest?: boolean;
};
type Row = {
  key: string;
  at: string;
  thread?: Thread;
  activity?: NotificationItem;
};
type Tab = 'all' | 'messages' | 'activity';
export function InboxScreen({
  initialTab = 'all',
  initialId,
  initialRecipient,
  onOpen,
  changed,
}: {
  initialTab?: Tab;
  initialId?: string;
  initialRecipient?: string;
  onOpen: (target: ActivityTarget) => void;
  changed: () => void;
}) {
  const [tab, setTab] = useState<Tab>(
      initialId ? 'activity' : initialRecipient ? 'messages' : initialTab,
    ),
    [query, setQuery] = useState(''),
    [search, setSearch] = useState(''),
    [unread, setUnread] = useState(false),
    [threads, setThreads] = useState<Thread[] | null>(null),
    [notifications, setNotifications] = useState<NotificationPage | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [selected, setSelected] = useState(''),
    [conversation, setConversation] = useState(false),
    [kind, setKind] = useState('');
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const [recipient, setRecipient] = useState(initialRecipient);
  const selectionChanged = useCallback((active: boolean) => {
    setConversation(active);
    if (active) setRecipient(undefined);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const load = useCallback(async () => {
    const version = ++generation.current;
    const params = new URLSearchParams({
      ...(search ? { q: search } : {}),
      ...(unread ? { unreadOnly: 'true' } : {}),
    }).toString();
    const result = await Promise.allSettled([
      request('/me/conversations' + (params ? '?' + params : '')),
      request('/me/notifications' + (params ? '?' + params : '')),
    ]);
    if (version !== generation.current) return;
    if (result[0].status === 'fulfilled' && result[0].value)
      setThreads((result[0].value as { items: Thread[] }).items);
    if (result[1].status === 'fulfilled' && result[1].value)
      setNotifications(result[1].value as NotificationPage);
    setError(
      result.some(r => r.status === 'rejected')
        ? 'Une partie de votre réception est indisponible. Vérifiez votre connexion et réessayez.'
        : '',
    );
    setLoading(false);
  }, [search, unread]);
  useEffect(() => {
    if (tab !== 'all') return;
    let active = true;
    const refresh = () => {
      if (active && AppState.currentState === 'active') void load();
    };
    void load();
    const timer = setInterval(refresh, 30000),
      subscription = AppState.addEventListener('change', refresh);
    return () => {
      active = false;
      invalidate();
      clearInterval(timer);
      subscription.remove();
    };
  }, [load, tab, invalidate]);
  const rows: Row[] = [
    ...(threads || [])
      .filter(t => !unread || t.unread > 0 || t.incomingRequest)
      .map(thread => ({
        key: 'thread:' + thread.id,
        at: thread.last?.createdAt || '',
        thread,
      })),
    ...(notifications?.items || []).map(activity => ({
      key: 'activity:' + activity.id,
      at: activity.createdAt,
      activity,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  async function openActivity(item: NotificationItem) {
    try {
      const target = (await request(
        '/me/notifications/' + item.id,
      )) as ActivityTarget;
      await request('/me/notifications/' + item.id + '/read', 'api', 'PUT');
      changed();
      if (target.video || target.actor) onOpen(target);
      else await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <View style={surfaceStyles.screen}>
      {!conversation && (
        <>
          <SurfaceHeader title="Réception">
            <RoundAction
              label="Actualiser la réception"
              icon="clock"
              onPress={() => {
                setLoading(true);
                void load();
              }}
            />
          </SurfaceHeader>
          <View style={surfaceStyles.search}>
            <Icon name="search" size={20} />
            <TextInput
              accessibilityLabel="Rechercher dans la boîte de réception"
              placeholder="Messages, activités, personnes"
              placeholderTextColor={p.secondary}
              value={query}
              onChangeText={setQuery}
              style={surfaceStyles.searchInput}
              returnKeyType="search"
            />
            {!!query && (
              <RoundAction
                label="Effacer la recherche"
                icon="close"
                onPress={() => setQuery('')}
              />
            )}
          </View>
          <SocialTabs
            value={tab}
            onChange={value => {
              setTab(value);
              setSelected('');
            }}
            items={[
              { key: 'all', label: 'Tout' },
              {
                key: 'messages',
                label: 'Messages',
                count: threads?.reduce((sum, t) => sum + t.unread, 0),
              },
              {
                key: 'activity',
                label: 'Activités',
                count: notifications?.unread,
              },
            ]}
          />
          <View style={s.filters}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: unread }}
              onPress={() => setUnread(v => !v)}
              style={[s.chip, unread && s.activeChip]}
            >
              <Text style={s.chipText}>Non lus</Text>
            </Pressable>
            {tab === 'activity' &&
              (
                [
                  '',
                  'comments',
                  'mentions',
                  'likes',
                  'follows',
                  'payments',
                ] as const
              ).map(value => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: kind === value }}
                  onPress={() => setKind(value)}
                  style={[s.chip, kind === value && s.activeChip]}
                >
                  <Text style={s.chipText}>
                    {
                      {
                        '': 'Tout',
                        comments: 'Commentaires',
                        mentions: 'Mentions',
                        likes: 'R�actions',
                        follows: 'Abonnés',
                        payments: 'Paiements',
                      }[value]
                    }
                  </Text>
                </Pressable>
              ))}
          </View>
        </>
      )}
      {!!error && tab !== 'all' && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {tab === 'messages' ? (
        <MessagesScreen
          embedded
          search={search}
          unreadOnly={unread}
          initialThread={selected}
          initialRecipient={recipient}
          onSelectionChange={selectionChanged}
        />
      ) : tab === 'activity' ? (
        <NotificationsScreen
          embedded
          search={search}
          kind={kind}
          unreadOnly={unread}
          initialId={initialId}
          onOpen={onOpen}
          changed={changed}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => item.key}
          refreshing={loading}
          onRefresh={() => {
            setLoading(true);
            void load();
          }}
          ListHeaderComponent={
            error ? (
              <SurfaceState
                title="Réception partiellement disponible"
                detail={error}
                retry={() => void load()}
              />
            ) : undefined
          }
          ListEmptyComponent={
            <SurfaceState
              loading={loading}
              title={
                loading
                  ? 'Ouverture de votre réception…'
                  : search
                  ? 'Aucun échange trouvé'
                  : 'Une nouvelle conversation commence ici'
              }
              detail={
                search
                  ? 'Essayez un nom ou quelques mots de votre échange.'
                  : 'Vos messages, demandes et activités se retrouveront ici.'
              }
            />
          }
          renderItem={({ item }) => {
            const name =
                item.thread?.peer.displayName ||
                item.activity?.actor?.displayName ||
                'TALA',
              avatar =
                item.thread?.peer.avatarUrl || item.activity?.actor?.avatarUrl,
              isUnread =
                !!item.thread?.unread ||
                (item.activity && !item.activity.readAt);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  item.thread
                    ? 'Conversation avec @' + item.thread.peer.username
                    : name + ' ' + notificationText(item.activity!)
                }
                onPress={() => {
                  if (item.thread) {
                    setSelected(item.thread.id);
                    setTab('messages');
                  } else if (item.activity) void openActivity(item.activity);
                }}
                style={[s.row, isUnread && s.unread]}
              >
                {avatar ? (
                  <Image source={{ uri: avatar }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, s.initial]}>
                    <Text style={s.initialText}>{name[0]}</Text>
                  </View>
                )}
                <View style={s.grow}>
                  <Text style={s.name}>{name}</Text>
                  <Text numberOfLines={2} style={s.preview}>
                    {item.thread
                      ? (item.thread.incomingRequest
                          ? 'Demande de message · '
                          : '') +
                        (item.thread.last?.text || 'Nouvelle conversation')
                      : notificationText(item.activity!) +
                        (item.activity?.video
                          ? ' · ' + item.activity.video.title
                          : '')}
                  </Text>
                </View>
                {isUnread && <View accessibilityLabel="Non lu" style={s.dot} />}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.sm,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: p.surface,
  },
  activeChip: { backgroundColor: social.accentSurface },
  chipText: { color: p.text, ...typography.caption },
  row: {
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: social.divider,
  },
  unread: { backgroundColor: p.surface },
  avatar: {
    width: social.avatarSmall,
    height: social.avatarSmall,
    borderRadius: social.avatarSmall / 2,
  },
  initial: {
    backgroundColor: social.accentSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: { color: p.accent, ...typography.heading },
  grow: { flex: 1, minWidth: 0 },
  name: { color: p.text, fontWeight: '700', fontSize: 14 },
  preview: {
    color: p.secondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent },
  error: { color: p.danger, padding: spacing.md, fontSize: 13 },
});
