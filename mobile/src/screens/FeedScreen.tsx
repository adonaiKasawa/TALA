import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Pressable,
  Switch,
  Text,
  View,
  type ListViewToken,
} from 'react-native';
import { Icon } from '../components/Icon';
import { NotificationBell } from '../notifications/NotificationBell';
import BlobUtil from 'react-native-blob-util';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  feedRequest,
  type FeedItem,
  type FeedPage,
  type Send,
} from '../feed/api';
import { FeedCard } from '../feed/FeedCard';
import { Library, Creator } from '../feed/Library';
import { feedStyles as s } from '../feed/styles';
import { layout } from '../components/theme';
import { Button, styles } from '../components/ui';
import { ProfileStories } from '../social/ProfileStories';
const settingsPath = BlobUtil.fs.dirs.DocumentDir + '/tala-player.json';
const swipeRetentionMs = 700;

export function FeedScreen({
  signedIn,
  canPublishStories = false,
  initialVideo = '',
  initialKind = 'short',
  onNotifications,
  activityRevision = 0,
}: {
  signedIn: boolean;
  canPublishStories?: boolean;
  initialVideo?: string;
  initialKind?: string;
  onNotifications?: () => void;
  activityRevision?: number;
}) {
  const [kind, setKind] = useState(initialKind),
    [mode, setMode] = useState('latest'),
    [creatorFilter, setCreatorFilter] = useState(''),
    [tag, setTag] = useState(''),
    [video, setVideo] = useState(initialVideo),
    [position, setPosition] = useState(0);
  const [items, setItems] = useState<FeedItem[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [{ index, anchorIndex }, setViewport] = useState({
      index: -1,
      anchorIndex: -1,
    }),
    [height, setHeight] = useState(600),
    [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [saver, setSaver] = useState(false),
    [panel, setPanel] = useState<'history' | 'controls' | null>(null),
    [creator, setCreator] = useState(''),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState(false);
  const [toolbarHeight, setToolbarHeight] = useState<number>(layout.header);
  const [muted, setMuted] = useState(false);
  const [storiesOpen, setStoriesOpen] = useState(false);
  const list = useRef<FlatList<FeedItem>>(null),
    fullScreenRef = useRef(false),
    loadingRef = useRef(false),
    generation = useRef(0);
  const viewability = useRef({
    itemVisiblePercentThreshold: 75,
    minimumViewTime: 100,
  }).current;
  const send: Send = useCallback(
    (path, method, body) => feedRequest(signedIn, path, method, body),
    [signedIn],
  );
  const query = `kind=${kind}&mode=${mode}${
    creatorFilter ? '&creator=' + creatorFilter : ''
  }${tag ? '&tag=' + encodeURIComponent(tag) : ''}${
    video ? '&video=' + video : ''
  }`;
  const load = useCallback(
    async (after?: string) => {
      if (after && loadingRef.current) return;
      const current = after ? generation.current : ++generation.current;
      loadingRef.current = true;
      setLoading(true);
      if (!after) setViewport({ index: -1, anchorIndex: -1 });
      try {
        const page = await send<FeedPage>(
          '/feed?' +
            query +
            (after ? '&cursor=' + encodeURIComponent(after) : ''),
        );
        if (current !== generation.current) return;
        setItems(old =>
          after
            ? [...old, ...page.items.filter(v => !old.some(x => x.id === v.id))]
            : page.items,
        );
        setCursor(page.nextCursor);
        setError('');
        if (!after) {
          // A replacement page is scrolled to its first item. FlatList does
          // not emit viewability again when the visible keys are unchanged.
          const firstIndex = page.items.length ? 0 : -1;
          setViewport({ index: firstIndex, anchorIndex: firstIndex });
          list.current?.scrollToOffset({ offset: 0, animated: false });
        }
      } catch (e) {
        if (current === generation.current) setError((e as Error).message);
      } finally {
        if (current === generation.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [query, send],
  );
  useEffect(() => {
    load();
    return () => {
      generation.current += 1;
    };
  }, [load]);
  useEffect(() => {
    BlobUtil.fs
      .readFile(settingsPath, 'utf8')
      .then(raw => {
        const settings = JSON.parse(raw);
        setSaver(settings.saver === true);
      })
      .catch(() => {});
    const sub = AppState.addEventListener('change', state =>
      setForeground(state === 'active'),
    );
    return () => sub.remove();
  }, []);
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      if (fullScreenRef.current) return;
      const first = viewableItems.find(v => v.isViewable);
      const nextIndex = first?.index ?? -1;
      setViewport(previous =>
        nextIndex === previous.index
          ? previous
          : {
              index: nextIndex,
              anchorIndex: nextIndex < 0 ? previous.anchorIndex : nextIndex,
            },
      );
    },
  ).current;
  useEffect(() => {
    if (index >= 0 || anchorIndex < 0) return;
    // The 75% viewability threshold leaves a gap between two pages.
    // Keep the existing players paused during it, then release them if
    // no video becomes visible (for example on the list footer).
    const timer = setTimeout(() => {
      setViewport(previous =>
        previous.index < 0 ? { index: -1, anchorIndex: -1 } : previous,
      );
    }, swipeRetentionMs);
    return () => clearTimeout(timer);
  }, [index, anchorIndex]);
  function tab(
    title: string,
    action: () => void,
    selected = false,
    primary = false,
  ) {
    return (
      <Pressable
        style={({ pressed }) => [
          s.tab,
          primary && s.primaryTab,
          pressed && s.tabPressed,
        ]}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={action}
      >
        <Text
          numberOfLines={1}
          style={[
            s.tabText,
            primary && s.primaryTabText,
            selected && s.selectedText,
          ]}
        >
          {title}
        </Text>
        {primary && (
          <View style={[s.tabIndicator, selected && s.tabIndicatorActive]} />
        )}
      </Pressable>
    );
  }
  function reset() {
    setCreatorFilter('');
    setTag('');
    setVideo('');
    setPosition(0);
  }
  return (
    <View style={s.flex}>
      <View pointerEvents="none" style={s.toolbarShade}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="feed-chrome" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity="0.58" />
              <Stop offset="0.55" stopColor="#000" stopOpacity="0.32" />
              <Stop offset="1" stopColor="#000" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#feed-chrome)" />
        </Svg>
      </View>
      <View
        style={[
          s.toolbar,
          !!(preferences || creatorFilter || tag || video) && s.toolbarSolid,
        ]}
        onLayout={event => setToolbarHeight(event.nativeEvent.layout.height)}
      >
        <View style={s.feedTabs}>
          {onNotifications && (
            <View style={{ position: 'absolute', left: 0 }}>
              <NotificationBell
                signedIn={signedIn}
                revision={activityRevision}
                onPress={onNotifications}
              />
            </View>
          )}
          {tab(
            'Découvrir',
            () => {
              reset();
              setMode('latest');
            },
            mode === 'latest',
            true,
          )}
          {tab(
            'Abonnements',
            () => {
              reset();
              setMode('following');
            },
            mode === 'following',
            true,
          )}
          {tab(
            'Favoris',
            () => {
              reset();
              setMode('saved');
            },
            mode === 'saved',
            true,
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Options du fil"
            accessibilityState={{ expanded: preferences }}
            onPress={() => setPreferences(v => !v)}
            style={s.optionsButton}
          >
            <Icon name="settings" size={20} />
          </Pressable>
        </View>
        {!preferences && !panel && !video && (
          <ProfileStories
            key={canPublishStories ? 'owner' : signedIn ? 'member' : 'guest'}
            signedIn={signedIn}
            owner={canPublishStories}
            onOverlayChange={setStoriesOpen}
          />
        )}
        {preferences && (
          <View style={s.preferenceSheet}>
            <View style={s.row}>
              {tab('Historique', () => setPanel('history'))}
              {tab('Contrôles', () => setPanel('controls'))}
            </View>
            <View style={s.row}>
              {tab(
                'Shorts',
                () => {
                  setVideo('');
                  setKind('short');
                },
                kind === 'short',
              )}
              {tab(
                'Longues',
                () => {
                  setVideo('');
                  setKind('long');
                },
                kind === 'long',
              )}
              <Switch
                accessibilityLabel="Économie de données"
                value={saver}
                trackColor={{ false: '#45464a', true: '#b97734' }}
                thumbColor="#ffc64b"
                onValueChange={value => {
                  setSaver(value);
                  BlobUtil.fs
                    .writeFile(
                      settingsPath,
                      JSON.stringify({ saver: value }),
                      'utf8',
                    )
                    .catch(() => {});
                }}
              />
              <Text style={s.tabText}>Économie de données</Text>
            </View>
          </View>
        )}
        {!!(creatorFilter || tag || video) && (
          <View style={s.row}>
            <Text style={styles.small}>
              {creatorFilter
                ? '@' + creatorFilter
                : tag
                ? '#' + tag
                : 'Reprise de lecture'}
            </Text>
            {tab('Tout le fil', reset)}
          </View>
        )}
      </View>
      <View
        style={s.flex}
        onLayout={e => {
          if (fullScreenRef.current) return;
          const nextHeight = Math.max(1, e.nativeEvent.layout.height);
          if (nextHeight === height) return;
          setHeight(nextHeight);
          // Preserve the selected reel when rotation or split-screen changes
          // the paging geometry. Otherwise the old offset straddles two reels.
          if (index >= 0)
            requestAnimationFrame(() =>
              list.current?.scrollToOffset({
                offset: nextHeight * index,
                animated: false,
              }),
            );
        }}
      >
        <FlatList
          ref={list}
          data={items}
          keyExtractor={item => item.id}
          pagingEnabled
          decelerationRate="fast"
          disableIntervalMomentum
          snapToInterval={height}
          snapToAlignment="start"
          scrollEnabled={!panel && !creator && !preferences && !storiesOpen}
          showsVerticalScrollIndicator={false}
          windowSize={3}
          maxToRenderPerBatch={2}
          initialNumToRender={2}
          getItemLayout={(_, i) => ({
            length: height,
            offset: height * i,
            index: i,
          })}
          viewabilityConfig={viewability}
          onViewableItemsChanged={onViewableItemsChanged}
          extraData={{
            index,
            anchorIndex,
            height,
            saver,
            foreground,
            panel,
            creator,
            preferences,
            storiesOpen,
            muted,
          }}
          renderItem={({ item, index: i }) => (
            <FeedCard
              item={item}
              onFullscreenChange={enabled => {
                fullScreenRef.current = enabled;
              }}
              active={
                i === index && foreground && !panel && !creator && !preferences && !storiesOpen
              }
              retain={foreground && index < 0 && i === anchorIndex}
              preload={foreground && anchorIndex >= 0 && i === anchorIndex + 1}
              height={height}
              saver={saver}
              muted={muted}
              onMutedChange={setMuted}
              signedIn={signedIn}
              send={send}
              initialPosition={video === item.id ? position : 0}
              removed={() => setItems(old => old.filter(v => v.id !== item.id))}
              creator={setCreator}
              tag={value => {
                reset();
                setTag(value);
              }}
            />
          )}
          onEndReachedThreshold={0.7}
          onEndReached={() => {
            if (cursor && !loading && !error) load(cursor);
          }}
          ListEmptyComponent={
            <View style={[s.empty, { paddingTop: toolbarHeight + 24 }]}>
              <Text style={styles.title}>
                {loading
                  ? 'Ouverture du fil…'
                  : error
                  ? 'Fil indisponible'
                  : 'Les premières histoires arrivent'}
              </Text>
              <Text
                accessibilityRole={error ? 'alert' : undefined}
                style={styles.text}
              >
                {loading
                  ? 'Vos prochaines découvertes se préparent.'
                  : error || 'Aucune vidéo publiée ne correspond à ce fil.'}
              </Text>
              {!loading && <Button title="Réessayer" onPress={() => load()} />}
            </View>
          }
          ListFooterComponent={
            items.length > 0 ? (
              <View style={s.empty}>
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
                <Button
                  secondary
                  disabled={loading}
                  title={
                    loading
                      ? 'Chargement…'
                      : cursor
                      ? 'Charger la suite'
                      : 'Actualiser le fil'
                  }
                  onPress={() => load(cursor || undefined)}
                />
              </View>
            ) : undefined
          }
        />
      </View>
      {!!panel && (
        <Library
          mode={panel}
          send={send}
          close={() => setPanel(null)}
          resume={(id, format, seconds) => {
            reset();
            setMode('latest');
            setVideo(id);
            setKind(format);
            setPosition(seconds);
            setPanel(null);
          }}
        />
      )}
      {!!creator && (
        <Creator
          username={creator}
          send={send}
          close={() => setCreator('')}
          videos={format => {
            reset();
            setCreatorFilter(creator);
            setKind(format);
            setMode('latest');
            setCreator('');
          }}
        />
      )}
    </View>
  );
}
