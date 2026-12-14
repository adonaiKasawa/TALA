import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { request } from '../services/session';
import { Action, Button } from '../components/ui';
import { VideoPicker, type SharedVideo } from '../messages/VideoPicker';
import { VideoSheet } from './VideoGrid';
type Message = {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
  video?: ({ available: true } & SharedVideo) | { available: false } | null;
};
type Thread = {
  id: string;
  peer: { username: string; displayName: string };
  last: Message | null;
  unread: number;
  status?: string;
  incomingRequest?: boolean;
};
type Page = {
  me: string;
  peer: Thread['peer'];
  items: Message[];
  nextCursor: string | null;
  status?: string;
  incomingRequest?: boolean;
  canSend?: boolean;
};
const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : 8 + (r % 4)).toString(16);
  });
export function MessagesScreen({
  search = '',
  unreadOnly = false,
  initialThread = '',
  initialRecipient = '',
  embedded = false,
  onSelectionChange,
}: {
  search?: string;
  unreadOnly?: boolean;
  initialThread?: string;
  initialRecipient?: string;
  embedded?: boolean;
  onSelectionChange?: (selected: boolean) => void;
} = {}) {
  const [threads, setThreads] = useState<Thread[]>([]),
    [selected, setSelected] = useState(initialThread),
    [username, setUsername] = useState(''),
    [page, setPage] = useState<Page | null>(null),
    [text, setText] = useState(''),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const [folder, setFolder] = useState<'inbox' | 'requests'>('inbox');
  const [attachment, setAttachment] = useState<SharedVideo | null>(null),
    [picking, setPicking] = useState(false),
    [playing, setPlaying] = useState<SharedVideo | null>(null);
  const pending = useRef<{
      clientId: string;
      text: string;
      videoId?: string;
    } | null>(null),
    generation = useRef(0);
  const activeThread = useRef(selected),
    olderLoaded = useRef(false);
  activeThread.current = selected;
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    if (!selected) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelected('');
      return true;
    });
    return () => listener.remove();
  }, [selected]);
  const load = useCallback(async () => {
    const version = ++generation.current;
    try {
      if (selected) {
        const value = (await request(
          `/conversations/${selected}/messages`,
        )) as Page;
        if (version !== generation.current) return;
        setPage(current =>
          current && olderLoaded.current
            ? {
                ...value,
                nextCursor: current.nextCursor,
                items: [
                  ...current.items.filter(
                    old => !value.items.some(v => v.id === old.id),
                  ),
                  ...value.items,
                ],
              }
            : value,
        );
        if (!value.status || value.status === 'accepted')
          await request(`/conversations/${selected}/read`, 'api', 'PUT');
      } else {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (unreadOnly) params.set('unreadOnly', 'true');
        const value = (await request(
          '/me/conversations' +
            (params.toString() ? '?' + params.toString() : ''),
        )) as {
          items: Thread[];
        };
        if (version !== generation.current) return;
        setThreads(value.items);
      }
      setError('');
    } catch (e) {
      if (version === generation.current) setError((e as Error).message);
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [selected, search, unreadOnly]);
  useEffect(() => {
    setPage(null);
    olderLoaded.current = false;
    setLoading(true);
    setText('');
    setAttachment(null);
    pending.current = null;
    load();
    const refresh = () => {
      if (AppState.currentState === 'active') void load();
    };
    const timer = setInterval(refresh, 10000),
      state = AppState.addEventListener('change', refresh);
    return () => {
      invalidate();
      clearInterval(timer);
      state.remove();
    };
  }, [load, invalidate]);
  useEffect(() => {
    onSelectionChange?.(!!selected);
  }, [selected, onSelectionChange]);
  useEffect(() => {
    if (initialThread) setSelected(initialThread);
  }, [initialThread]);
  useEffect(() => {
    let alive = true;
    if (initialRecipient)
      request('/me/conversations', 'api', 'POST', {
        username: initialRecipient,
      })
        .then(value => {
          if (alive) setSelected((value as { id: string }).id);
        })
        .catch(e => {
          if (alive) setError(e.message);
        });
    return () => {
      alive = false;
    };
  }, [initialRecipient]);
  async function open() {
    const value = (await request('/me/conversations', 'api', 'POST', {
      username: username.trim().replace(/^@/, ''),
    })) as { id: string };
    setUsername('');
    setFolder('inbox');
    setSelected(value.id);
  }
  async function send() {
    if ((!text.trim() && !attachment) || !page || page.canSend === false)
      return false;
    const outgoing =
      pending.current?.text === text.trim() &&
      pending.current?.videoId === attachment?.id
        ? pending.current
        : {
            clientId: uuid(),
            text: text.trim(),
            ...(attachment ? { videoId: attachment.id } : {}),
          };
    pending.current = outgoing;
    await request(
      `/conversations/${selected}/messages`,
      'api',
      'POST',
      outgoing,
    );
    if (activeThread.current !== selected) return;
    pending.current = null;
    setText('');
    setAttachment(null);
    await load();
  }
  async function decide(accept: boolean) {
    await request(`/conversations/${selected}/request`, 'api', 'PUT', {
      accept,
    });
    if (activeThread.current !== selected) return;
    if (accept) {
      setFolder('inbox');
      await load();
    } else setSelected('');
  }
  const displayed = threads.filter(thread =>
    folder === 'requests' ? thread.incomingRequest : !thread.incomingRequest,
  );
  return (
    <View style={s.flex}>
      <View style={[s.header, embedded && !selected && s.embeddedHeader]}>
        {selected && (
          <Button secondary title="Retour" onPress={() => setSelected('')} />
        )}
        {selected && !!page?.peer && (
          <View style={s.peerAvatar}>
            <Text style={s.peerInitial}>
              {page.peer.displayName.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        {(!embedded || selected) && (
          <Text style={s.title}>{page?.peer.displayName || 'Messages'}</Text>
        )}
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {selected ? (
        <>
          {page?.status === 'pending' && (
            <View style={s.request}>
              <Text style={s.preview}>
                {page.incomingRequest
                  ? 'Acceptez cette demande pour répondre. Le message reste non lu avant acceptation.'
                  : 'Un premier message est autorisé. Attendez ensuite l’acceptation du destinataire.'}
              </Text>
              {page.incomingRequest && (
                <View style={s.requestActions}>
                  <Action
                    title="Accepter la demande"
                    work={() => decide(true)}
                  />
                  <Action
                    title="Refuser la demande"
                    secondary
                    work={() => decide(false)}
                  />
                </View>
              )}
            </View>
          )}
          {page?.status === 'declined' && (
            <Text style={s.empty}>
              Cette conversation n’est pas disponible.
            </Text>
          )}
          <FlatList
            inverted
            data={page ? [...page.items].reverse() : []}
            keyExtractor={v => v.id}
            contentContainerStyle={s.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListFooterComponent={
              page?.nextCursor ? (
                <Action
                  secondary
                  title="Messages précédents"
                  work={async () => {
                    const older = (await request(
                      `/conversations/${selected}/messages?before=${page.nextCursor}`,
                    )) as Page;
                    if (activeThread.current !== selected) return;
                    olderLoaded.current = true;
                    setPage(current =>
                      current
                        ? {
                            ...current,
                            nextCursor: older.nextCursor,
                            items: [
                              ...older.items,
                              ...current.items.filter(
                                v => !older.items.some(o => o.id === v.id),
                              ),
                            ],
                          }
                        : current,
                    );
                  }}
                />
              ) : undefined
            }
            ListEmptyComponent={
              <Text style={s.empty}>
                {loading ? 'Chargement…' : 'Commencez la conversation.'}
              </Text>
            }
            renderItem={({ item }) => (
              <View
                style={[s.bubble, item.senderId === page?.me ? s.own : s.peer]}
              >
                <Text style={s.message}>{item.text}</Text>
                {item.video &&
                  (item.video.available ? (
                    <Button
                      secondary
                      title={'Regarder « ' + item.video.title + ' »'}
                      onPress={() => {
                        if (item.video?.available) setPlaying(item.video);
                      }}
                    />
                  ) : (
                    <Text style={s.preview}>Vidéo indisponible</Text>
                  ))}
                <Text style={s.time}>
                  {new Date(item.createdAt).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            )}
          />
          {!!page && page.canSend !== false && (
            <>
              {attachment && (
                <View style={s.request}>
                  <Text style={s.message}>{attachment.title}</Text>
                  <Button
                    secondary
                    title="Retirer la vidéo jointe"
                    onPress={() => setAttachment(null)}
                  />
                </View>
              )}
              <View style={s.composer}>
                <Button
                  secondary
                  title="Vidéo"
                  onPress={() => setPicking(true)}
                />
                <TextInput
                  accessibilityLabel="Votre message"
                  placeholder="Votre message…"
                  placeholderTextColor="#888"
                  style={s.input}
                  value={text}
                  onChangeText={setText}
                  multiline
                  maxLength={2000}
                />
                <Action title="Envoyer" work={send} />
              </View>
            </>
          )}
        </>
      ) : (
        <>
          <View style={s.requestActions}>
            {(['inbox', 'requests'] as const).map(value => (
              <Button
                key={value}
                secondary
                selected={folder === value}
                title={
                  value === 'inbox'
                    ? 'Conversations'
                    : 'Demandes · ' +
                      threads.filter(thread => thread.incomingRequest).length
                }
                onPress={() => setFolder(value)}
              />
            ))}
          </View>
          <View style={s.newThread}>
            <TextInput
              accessibilityLabel="Pseudonyme du destinataire"
              placeholder="Écrire à @pseudonyme"
              placeholderTextColor="#888"
              autoCapitalize="none"
              value={username}
              onChangeText={setUsername}
              style={s.input}
            />
            <Action title="Ouvrir" work={open} />
          </View>
          <FlatList
            data={displayed}
            keyExtractor={v => v.id}
            ListEmptyComponent={
              <Text style={s.empty}>
                {loading
                  ? 'Chargement…'
                  : folder === 'requests'
                  ? 'Aucune demande de message.'
                  : 'Vos conversations privées apparaîtront ici.'}
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Conversation avec @' + item.peer.username}
                style={s.thread}
                onPress={() => setSelected(item.id)}
              >
                <View style={s.initial}>
                  <Text style={s.initialText}>{item.peer.displayName[0]}</Text>
                </View>
                <View style={s.flex}>
                  <Text style={s.person}>{item.peer.displayName}</Text>
                  <Text numberOfLines={1} style={s.preview}>
                    {item.status === 'pending' && !item.incomingRequest
                      ? 'Demande envoyée · '
                      : ''}
                    {item.last?.text || 'Nouvelle conversation'}
                  </Text>
                </View>
                {item.unread > 0 && <Text style={s.badge}>{item.unread}</Text>}
              </Pressable>
            )}
          />
        </>
      )}
      {picking && (
        <VideoPicker
          close={() => setPicking(false)}
          choose={video => {
            setAttachment(video);
            setPicking(false);
          }}
        />
      )}
      {playing && (
        <VideoSheet item={playing} signedIn close={() => setPlaying(null)} />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  embeddedHeader: { padding: 0, height: 0 },
  request: { padding: 12, gap: 8 },
  requestActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 8,
  },
  flex: { flex: 1 },
  header: { padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16 },
  peerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#30271c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  peerInitial: { color: '#ffc64b', fontSize: 17, fontWeight: '800' },
  title: { color: '#fff', fontSize: 26, fontWeight: '800', flex: 1 },
  error: { color: '#ff9db2', padding: 16 },
  newThread: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    color: '#fff',
    fontSize: 15,
    backgroundColor: '#242629',
    borderRadius: 14,
    padding: 14,
    maxHeight: 120,
  },
  empty: { color: '#aaa', textAlign: 'center', padding: 40, lineHeight: 22 },
  thread: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#242629',
  },
  initial: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#30271c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: { color: '#ffc64b', fontSize: 22, fontWeight: '700' },
  person: { color: '#fff', fontSize: 16, fontWeight: '700' },
  preview: { color: '#aaa', marginTop: 6 },
  badge: {
    color: '#0e1012',
    backgroundColor: '#ffc64b',
    padding: 6,
    borderRadius: 12,
    overflow: 'hidden',
  },
  list: { padding: 16, gap: 12 },
  bubble: { maxWidth: '85%', padding: 14, borderRadius: 18, gap: 6 },
  own: { alignSelf: 'flex-end', backgroundColor: '#554022' },
  peer: { alignSelf: 'flex-start', backgroundColor: '#242629' },
  message: { color: '#fff', fontSize: 16, lineHeight: 22 },
  time: { color: '#bbb', fontSize: 10, alignSelf: 'flex-end' },
  composer: {
    padding: 12,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#303236',
  },
});
