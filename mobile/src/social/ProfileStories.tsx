import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  types,
} from '@react-native-documents/picker';
import BlobUtil from 'react-native-blob-util';
import Video from 'react-native-video';
import { feedRequest } from '../feed/api';
import {
  storyByteLimit,
  storyMediaSource,
  uploadStoryMedia,
  type StoryUploadType,
} from '../services/session';
import { Icon, type IconName } from '../components/Icon';
import { Button } from '../components/ui';
import {
  palette,
  radius,
  social,
  spacing,
  touch,
  typography,
} from '../components/theme';
import { RoundAction, SurfaceHeader, SurfaceState } from './Surface';

type Story = {
  id: string;
  caption: string;
  mime: string;
  createdAt: string;
  expiresAt: string;
};
type Album = { id: string; title: string; stories: Story[] };
type Page = { active: Story[]; highlights: Album[]; archive?: Story[] };
type StoryGroup = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  own: boolean;
  stories: Story[];
};
type Picked = { uri: string; mime: StoryUploadType; name: string };
type Screen = 'compose' | 'archive' | 'album' | 'watch';

function label(story: Story) {
  return (
    story.caption ||
    'Story du ' + new Date(story.createdAt).toLocaleString('fr-FR')
  );
}

function Tile({
  title,
  icon,
  active,
  compact,
  group,
  onPress,
}: {
  title: string;
  icon: IconName;
  active?: boolean;
  compact?: boolean;
  group?: StoryGroup;
  onPress: () => void;
}) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={group && !group.own ? 'Stories de ' + title : title}
      style={[s.tile, compact && s.compactTile]}
      onPress={onPress}
    >
      <View style={[s.ring, compact && s.compactRing, active && s.active]}>
        {group ? (
          <>
            <Text style={s.initial}>{Array.from(group.displayName)[0]?.toLocaleUpperCase('fr')}</Text>
            {!!group.avatarUrl && group.avatarUrl !== failedAvatar && (
              <Image
                accessible={false}
                source={{ uri: group.avatarUrl }}
                style={s.avatar}
                onError={() => setFailedAvatar(group.avatarUrl)}
              />
            )}
          </>
        ) : <Icon name={icon} size={compact ? 20 : 24} />}
      </View>
      <Text style={s.label} numberOfLines={compact ? 1 : 2}>
        {title}
      </Text>
    </Pressable>
  );
}

function StoryPlayer({ story, signedIn }: { story: Story; signedIn: boolean }) {
  const [source, setSource] =
    useState<Awaited<ReturnType<typeof storyMediaSource>>>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { height } = useWindowDimensions();
  useEffect(() => {
    let active = true;
    void storyMediaSource(story.id, signedIn)
      .then(value => {
        if (active) setSource(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [story.id, signedIn, attempt]);

  if (error)
    return (
      <SurfaceState
        title="Cette story ne peut pas s’ouvrir"
        retry={() => {
          setError(false);
          setSource(undefined);
          setAttempt(value => value + 1);
        }}
      />
    );
  if (!source) return <SurfaceState loading title="Chargement de la story…" />;
  const style = [s.media, { height: Math.min(height * 0.56, 520) }];
  return story.mime === 'video/mp4' ? (
    <Video
      source={source}
      controls
      paused={false}
      resizeMode="contain"
      style={style}
      onError={() => setError(true)}
    />
  ) : (
    <Image
      source={source}
      accessibilityLabel={story.caption || 'Photo de la story'}
      resizeMode="contain"
      style={style}
      onError={() => setError(true)}
    />
  );
}

export function ProfileStories({
  username,
  signedIn,
  owner = false,
  onOverlayChange,
}: {
  username?: string;
  signedIn: boolean;
  owner?: boolean;
  onOverlayChange?: (open: boolean) => void;
}) {
  const home = username === undefined;
  const [page, setPage] = useState<Page>();
  const [groups, setGroups] = useState<StoryGroup[]>();
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState('');
  const [screen, setScreen] = useState<Screen>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Picked>();
  const [caption, setCaption] = useState('');
  const [album, setAlbum] = useState<Album>();
  const [title, setTitle] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [queue, setQueue] = useState<Story[]>([]);
  const [position, setPosition] = useState(0);
  const [watchTitle, setWatchTitle] = useState('');
  const overlay = !!screen;

  useEffect(() => {
    if (!overlay || !onOverlayChange) return;
    onOverlayChange(true);
    return () => onOverlayChange(false);
  }, [overlay, onOverlayChange]);

  useEffect(() => {
    if (!home) return;
    const connection = AppState.addEventListener('change', state => {
      if (state === 'active') setAttempt(value => value + 1);
    });
    return () => connection.remove();
  }, [home]);

  useEffect(() => {
    let active = true;
    const path = home ? '/feed/stories' : owner
      ? '/me/stories'
      : '/profiles/' + encodeURIComponent(username) + '/stories';
    void feedRequest<Page | { groups: StoryGroup[] }>(signedIn, path)
      .then(result => {
        if (!active) return;
        if (home) {
          if (!('groups' in result) || !Array.isArray(result.groups)) throw new Error();
          setGroups(result.groups);
        } else {
          if (!('active' in result) || !Array.isArray(result.active) || !Array.isArray(result.highlights)) throw new Error();
          setPage(result);
        }
        setNow(Date.now());
        setError('');
      })
      .catch(() => {
        if (!active) return;
        if (home) setGroups(undefined);
        setError('Stories indisponibles. Vérifiez votre connexion.');
      });
    return () => {
      active = false;
    };
  }, [home, owner, username, signedIn, attempt]);
  useEffect(() => {
    const stories = home ? groups?.flatMap(group => group.stories) : page?.active;
    const expirations = stories
      ?.map(story => Date.parse(story.expiresAt) - Date.now())
      .filter(delay => delay > 0);
    if (!expirations?.length) return;
    const timer = setTimeout(() => {
      setNow(Date.now());
      setAttempt(value => value + 1);
    }, Math.min(...expirations) + 100);
    return () => clearTimeout(timer);
  }, [home, page, groups]);

  const activeStories =
    page?.active.filter(story => Date.parse(story.expiresAt) > now) ?? [];
  const recent = (groups ?? []).map(group => ({
    ...group,
    stories: group.stories.filter(story => Date.parse(story.expiresAt) > now),
  })).filter(group => group.stories.length);
  const highlights = page?.highlights ?? [];
  const archive = page?.archive ?? [];
  const story = queue[position];

  function open(next: Screen) {
    setNotice('');
    setScreen(next);
  }
  function watch(items: Story[], name: string) {
    setQueue(items);
    setPosition(0);
    setWatchTitle(name);
    open('watch');
  }
  function edit(item?: Album) {
    setAlbum(item);
    setTitle(item?.title ?? '');
    setIds(item?.stories.map(entry => entry.id) ?? []);
    open('album');
  }
  async function mutate(job: () => Promise<unknown>, next?: Screen) {
    if (busy) return;
    setNotice('');
    setBusy(true);
    try {
      await job();
      setAttempt(value => value + 1);
      setScreen(next);
    } catch (failure) {
      setNotice(
        failure instanceof Error
          ? failure.message
          : 'Cette action n’a pas abouti.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function choose() {
    setNotice('');
    try {
      const [file] = await pick({ type: [types.images, types.video] });
      if (
        !file ||
        (file.type !== 'image/jpeg' &&
          file.type !== 'image/png' &&
          file.type !== 'video/mp4')
      )
        throw new Error('Choisissez une image JPEG/PNG ou une vidéo MP4.');
      if (!file.size || file.size > storyByteLimit)
        throw new Error('Choisissez un fichier de 6 Mio maximum.');
      setPicked({ uri: file.uri, mime: file.type, name: file.name || 'Story' });
    } catch (failure) {
      if (
        isErrorWithCode(failure) &&
        failure.code === errorCodes.OPERATION_CANCELED
      )
        return;
      setNotice(
        failure instanceof Error
          ? failure.message
          : 'Impossible d’ouvrir ce fichier.',
      );
    }
  }
  async function publish() {
    if (!picked) return;
    await mutate(async () => {
      const [file] = await keepLocalCopy({
        files: [
          { uri: picked.uri, fileName: 'tala-story-' + Date.now() + '.bin' },
        ],
        destination: 'cachesDirectory',
      });
      if (file.status !== 'success')
        throw new Error('Impossible d’ouvrir le fichier.');
      const path = decodeURIComponent(file.localUri.replace(/^file:\/\//, ''));
      try {
        await uploadStoryMedia(path, picked.mime, caption);
      } finally {
        await BlobUtil.fs.unlink(path).catch(() => {});
      }
    });
  }
  function remove(path: string, name: string) {
    Alert.alert(
      'Supprimer ' + name + ' ?',
      name === 'la story'
        ? 'Elle sera aussi retirée de ses albums.'
        : 'Les stories sont conservées dans votre archive.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () =>
            void mutate(() => feedRequest(signedIn, path, 'DELETE'), 'archive'),
        },
      ],
    );
  }

  if (!owner && page && !activeStories.length && !highlights.length && !error)
    return null;
  return (
    <View style={[s.section, home && s.home]}>
      {(owner || activeStories.length > 0 || highlights.length > 0 || recent.length > 0) && (
        <ScrollView
          horizontal
          contentContainerStyle={[s.rail, home && s.compactRail]}
          keyboardShouldPersistTaps="handled"
        >
          {owner && (
            <Tile
              title="Ajouter une story"
              icon="plus"
              compact={home}
              onPress={() => {
                setPicked(undefined);
                setCaption('');
                open('compose');
              }}
            />
          )}
          {recent.map(group => {
            const name = group.own ? 'Ma story' : group.displayName;
            return (
              <Tile
                key={group.id}
                title={name}
                group={group}
                icon="play"
                active
                compact
                onPress={() => watch(group.stories, name)}
              />
            );
          })}
          {!!activeStories.length && (
            <Tile
              title="Stories récentes"
              icon="play"
              active
              onPress={() => watch(activeStories, 'Stories récentes')}
            />
          )}
          {highlights.map(group => (
            <Tile
              title={group.title}
              key={group.id}
              icon="bookmark"
              onPress={() => watch(group.stories, group.title)}
            />
          ))}
        </ScrollView>
      )}
      {owner && !home && (
        <Button
          title="Gérer mes stories et albums"
          secondary
          onPress={() => open('archive')}
        />
      )}
      {!(home ? groups : page) && !error && (
        <Text style={s.note} accessibilityLiveRegion="polite">
          Chargement des stories…
        </Text>
      )}
      {home && groups && !recent.length && !error && (
        <Text style={s.note} accessibilityLiveRegion="polite">Aucune story récente.</Text>
      )}
      {!!error && (
        <SurfaceState
          title={error}
          retry={() => setAttempt(value => value + 1)}
        />
      )}
      {!!screen && (
        <Modal
          animationType="slide"
          onRequestClose={() => {
            if (!busy) setScreen(undefined);
          }}
        >
          <SafeAreaView style={s.screen}>
            <SurfaceHeader
              title={
                screen === 'compose'
                  ? 'Ajouter une story'
                  : screen === 'watch'
                  ? watchTitle
                  : screen === 'album'
                  ? 'Album à la une'
                  : 'Mes stories et albums'
              }
            >
              {!busy && (
                <RoundAction
                  icon="close"
                  label="Fermer les stories"
                  onPress={() => setScreen(undefined)}
                />
              )}
            </SurfaceHeader>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.body}
            >
              {!!notice && (
                <Text style={s.error} accessibilityRole="alert">
                  {notice}
                </Text>
              )}
              {screen === 'compose' && (
                <>
                  <Text style={s.note}>
                    Visible pendant 24 h. JPEG, PNG ou MP4 compatible de 30 s
                    maximum. Taille maximale de 6 Mio.
                  </Text>
                  <Button
                    secondary
                    disabled={busy}
                    title="Choisir une photo ou une vidéo"
                    onPress={() => void choose()}
                  />
                  {!!picked && <Text style={s.note}>{picked.name}</Text>}
                  <TextInput
                    style={s.input}
                    accessibilityLabel="Légende de la story"
                    placeholder="Légende facultative"
                    placeholderTextColor={palette.secondary}
                    maxLength={220}
                    multiline
                    value={caption}
                    editable={!busy}
                    onChangeText={setCaption}
                  />
                  <Button
                    title={busy ? 'Publication…' : 'Publier la story'}
                    disabled={!picked || busy}
                    onPress={() => void publish()}
                  />
                </>
              )}
              {screen === 'watch' && story && (
                <>
                  <StoryPlayer
                    key={story.id}
                    story={story}
                    signedIn={signedIn}
                  />
                  {!!story.caption && (
                    <Text style={s.text}>{story.caption}</Text>
                  )}
                  <View style={s.pagination}>
                    <Button
                      secondary
                      title="Précédente"
                      disabled={position === 0}
                      onPress={() => setPosition(value => value - 1)}
                    />
                    <Text style={s.note} accessibilityLiveRegion="polite">
                      {position + 1} / {queue.length}
                    </Text>
                    <Button
                      secondary
                      title="Suivante"
                      disabled={position + 1 >= queue.length}
                      onPress={() => setPosition(value => value + 1)}
                    />
                  </View>
                </>
              )}
              {screen === 'archive' && (
                <>
                  <Text style={s.note}>
                    Votre archive est privée. Les stories y restent 30 jours
                    après leur expiration, ou aussi longtemps qu’elles sont à la
                    une.
                  </Text>
                  {!!archive.length && (
                    <Button
                      disabled={busy}
                      title="Créer un album à la une"
                      onPress={() => edit()}
                    />
                  )}
                  {highlights.map(group => (
                    <Button
                      key={group.id}
                      disabled={busy}
                      secondary
                      title={'Modifier « ' + group.title + ' »'}
                      onPress={() => edit(group)}
                    />
                  ))}
                  {!!error && (
                    <SurfaceState
                      title={error}
                      retry={() => setAttempt(value => value + 1)}
                    />
                  )}
                  {!archive.length && !error && (
                    <Text style={s.note}>
                      {page
                        ? 'Aucune story dans votre archive.'
                        : 'Chargement de l’archive…'}
                    </Text>
                  )}
                  {archive.map(item => (
                    <View style={s.row} key={item.id}>
                      <Pressable
                        style={s.rowLabel}
                        accessibilityRole="button"
                        disabled={busy}
                        onPress={() => watch([item], 'Ma story')}
                      >
                        <Text style={s.text}>{label(item)}</Text>
                      </Pressable>
                      <Button
                        danger
                        disabled={busy}
                        title="Supprimer"
                        onPress={() =>
                          remove('/stories/' + item.id, 'la story')
                        }
                      />
                    </View>
                  ))}
                </>
              )}
              {screen === 'album' && (
                <>
                  <TextInput
                    style={s.input}
                    accessibilityLabel="Nom de l’album"
                    placeholder="Nom de l’album"
                    placeholderTextColor={palette.secondary}
                    maxLength={40}
                    value={title}
                    editable={!busy}
                    onChangeText={setTitle}
                  />
                  <Text style={s.note}>Stories dans l’ordre de sélection</Text>
                  {archive.map(item => {
                    const selected = ids.includes(item.id);
                    return (
                      <Pressable
                        key={item.id}
                        style={s.rowLabel}
                        disabled={busy || (!selected && ids.length >= 20)}
                        accessibilityRole="checkbox"
                        accessibilityLabel={label(item)}
                        accessibilityState={{ checked: selected }}
                        onPress={() =>
                          setIds(value =>
                            selected
                              ? value.filter(id => id !== item.id)
                              : [...value, item.id],
                          )
                        }
                      >
                        <Text style={s.text}>
                          {selected ? ids.indexOf(item.id) + 1 + '. ' : '○ '}
                          {label(item)}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Button
                    disabled={busy || !title.trim() || !ids.length}
                    title="Enregistrer l’album"
                    onPress={() =>
                      void mutate(
                        () =>
                          feedRequest(
                            signedIn,
                            '/me/story-highlights' +
                              (album ? '/' + album.id : ''),
                            album ? 'PUT' : 'POST',
                            { title: title.trim(), storyIds: ids },
                          ),
                        'archive',
                      )
                    }
                  />
                  {!!album && (
                    <Button
                      danger
                      disabled={busy}
                      title="Supprimer l’album"
                      onPress={() =>
                        remove('/me/story-highlights/' + album.id, 'l’album')
                      }
                    />
                  )}
                </>
              )}
            </ScrollView>
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: social.gutter, gap: spacing.sm },
  home: { paddingHorizontal: spacing.sm, gap: spacing.xs },
  rail: { paddingVertical: spacing.sm, gap: spacing.sm },
  compactRail: { paddingTop: 0, paddingBottom: spacing.xs, gap: spacing.xs },
  tile: {
    width: 76,
    minHeight: touch.minimum,
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactTile: { width: 76, gap: 2 },
  ring: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  compactRing: { width: touch.minimum, height: touch.minimum, overflow: 'hidden' },
  initial: { color: palette.accent, ...typography.body },
  avatar: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  active: { borderColor: palette.accent, borderWidth: 2 },
  label: { color: palette.text, textAlign: 'center', ...typography.caption },
  note: { color: palette.secondary, ...typography.caption },
  text: { color: palette.text, ...typography.body },
  error: { color: palette.danger, ...typography.body },
  screen: { flex: 1, backgroundColor: palette.background },
  body: { padding: social.gutter, gap: spacing.md },
  input: {
    minHeight: touch.minimum,
    color: palette.text,
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    borderRadius: radius.control,
    padding: spacing.md,
  },
  media: { width: '100%', backgroundColor: palette.background },
  pagination: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowLabel: {
    minHeight: touch.minimum,
    justifyContent: 'center',
    flexShrink: 1,
    paddingVertical: spacing.sm,
  },
});
