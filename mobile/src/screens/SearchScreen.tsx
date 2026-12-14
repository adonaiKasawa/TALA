import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { feedRequest, type FeedPage } from '../feed/api';
import { VideoGrid, type GridItem } from './VideoGrid';
import { ActiveChallenges } from '../video/Challenges';
import { Icon } from '../components/Icon';
import {
  palette as p,
  radius,
  social,
  spacing,
  typography,
} from '../components/theme';
import {
  RoundAction,
  SocialTabs,
  SurfaceHeader,
  SurfaceState,
  surfaceStyles,
} from '../social/Surface';
import {
  ExplorerFiltersSheet,
  emptyExplorerFilters,
  type ExplorerFilters,
} from '../social/ExplorerFilters';
import { readSearchHistory, saveSearchHistory } from '../social/search-history';
type Person = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  verified?: boolean;
};
type Results = {
  creators: Person[];
  videos: GridItem[];
  hashtags: string[];
  sounds?: { id: string; label: string; reuseAllowed: boolean }[];
};
type Trends = {
  videos: GridItem[];
  hashtags: { tag: string; viewers: number }[];
};
type Type = 'all' | 'videos' | 'creators' | 'hashtags' | 'sounds';
export function SearchScreen({
  signedIn,
  accountId,
  country,
  onProfile,
  onSignIn,
}: {
  signedIn: boolean;
  accountId?: string;
  country?: string | null;
  onProfile?: (username: string) => void;
  onSignIn?: () => void;
}) {
  const [query, setQuery] = useState(''),
    [result, setResult] = useState<Results | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [mode, setMode] = useState<'foryou' | 'trends' | 'challenges'>('foryou'),
    [region, setRegion] = useState<'africa' | 'global' | 'country'>('africa'),
    [type, setType] = useState<Type>('all'),
    [filters, setFilters] = useState<ExplorerFilters>(emptyExplorerFilters),
    [filtering, setFiltering] = useState(false),
    [history, setHistory] = useState<string[]>([]),
    [items, setItems] = useState<GridItem[]>([]),
    [trends, setTrends] = useState<Trends | null>(null),
    [cursor, setCursor] = useState<string | null>(null),
    [attempt, setAttempt] = useState(0),
    [sound, setSound] = useState('');
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    let active = true;
    void readSearchHistory(accountId).then(value => {
      if (active) setHistory(value);
    });
    return () => {
      active = false;
    };
  }, [accountId]);
  const remember = useCallback(
    (text: string) => {
      const value = text.trim();
      if (value.length < 2) return;
      setHistory(current => {
        const next = [value, ...current.filter(old => old !== value)].slice(
          0,
          20,
        );
        void saveSearchHistory(accountId, next).catch(() => {});
        return next;
      });
    },
    [accountId],
  );
  const choose = (text: string) => {
    setQuery(text);
    setSound('');
    remember(text);
  };
  useEffect(() => {
    const version = ++generation.current,
      params = new URLSearchParams();
    if (filters.country) params.set('country', filters.country);
    if (filters.language) params.set('language', filters.language);
    if (filters.category) params.set('category', filters.category);
    setError('');
    setLoading(true);
    setResult(null);
    setCursor(null);
    setItems([]);
    if (mode === 'challenges' && query.trim().length < 2) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(
      () => {
        let path: string;
        if (query.trim().length >= 2 && !sound) {
          params.set('q', query.trim());
          params.set('sort', filters.sort);
          if (filters.kind) params.set('kind', filters.kind);
          path = '/search?' + params.toString();
        } else if (mode === 'trends' && !sound) {
          path =
            '/discover/trends?' +
            (region === 'country' && country
              ? 'country=' + encodeURIComponent(country)
              : 'region=' + region);
        } else {
          params.set('kind', filters.kind || 'short');
          params.set('limit', '18');
          if (sound) params.set('sound', sound);
          path =
            (signedIn ? '/discover?mode=foryou&' : '/feed?mode=latest&') +
            params.toString();
        }
        void feedRequest<Results | Trends | FeedPage>(signedIn, path)
          .then(data => {
            if (version !== generation.current) return;
            if (query.trim().length >= 2 && !sound) setResult(data as Results);
            else if (mode === 'trends' && !sound) {
              setTrends(data as Trends);
              setItems((data as Trends).videos);
            } else {
              setItems((data as FeedPage).items);
              setCursor((data as FeedPage).nextCursor);
            }
          })
          .catch(e => {
            if (version === generation.current) setError(e.message);
          })
          .finally(() => {
            if (version === generation.current) setLoading(false);
          });
      },
      query.trim().length >= 2 ? 300 : 0,
    );
    return () => {
      invalidate();
      clearTimeout(timer);
    };
  }, [
    query,
    filters,
    signedIn,
    mode,
    region,
    country,
    attempt,
    sound,
    invalidate,
  ]);
  async function more() {
    if (!cursor || loading) return;
    const version = generation.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        kind: filters.kind || 'short',
        limit: '18',
        cursor,
        ...(filters.country ? { country: filters.country } : {}),
        ...(filters.language ? { language: filters.language } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(sound ? { sound } : {}),
      });
      const page = await feedRequest<FeedPage>(
        signedIn,
        (signedIn ? '/discover?mode=foryou&' : '/feed?mode=latest&') +
          params.toString(),
      );
      if (version !== generation.current) return;
      setItems(current => [
        ...current,
        ...page.items.filter(v => !current.some(old => old.id === v.id)),
      ]);
      setCursor(page.nextCursor);
    } catch (e) {
      if (version === generation.current) setError((e as Error).message);
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }
  const searching = query.trim().length >= 2 && !sound;
  const videoItems = searching ? result?.videos || [] : items;
  return (
    <View style={surfaceStyles.screen}>
      <SurfaceHeader title="Explorer">
        <RoundAction
          label="Filtres de recherche"
          icon="sliders"
          onPress={() => setFiltering(true)}
        />
      </SurfaceHeader>
      <View style={surfaceStyles.search}>
        <Icon name="search" size={20} />
        <TextInput
          accessibilityLabel="Rechercher des vidéos, créateurs et hashtags"
          placeholder="Une vidéo, un nom, un son…"
          placeholderTextColor={p.secondary}
          value={query}
          onChangeText={text => {
            setQuery(text);
            setSound('');
          }}
          onSubmitEditing={() => remember(query)}
          returnKeyType="search"
          autoCapitalize="none"
          maxLength={100}
          style={surfaceStyles.searchInput}
        />
        {!!query && (
          <RoundAction
            label="Effacer la recherche"
            icon="close"
            onPress={() => {
              setQuery('');
              setSound('');
            }}
          />
        )}
      </View>
      {searching ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.typeBar}
          contentContainerStyle={s.typeContent}
        >
          {(
            [
              ['all', 'Tout'],
              ['videos', 'Vidéos'],
              ['creators', 'Profils'],
              ['hashtags', 'Hashtags'],
              ['sounds', 'Musiques'],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: type === key }}
              onPress={() => setType(key)}
              key={key}
              style={[s.chip, type === key && s.selected]}
            >
              <Text style={s.chipText}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <SocialTabs
          value={mode}
          onChange={value => {
            setMode(value);
            setSound('');
          }}
          items={[
            { key: 'foryou', label: 'Pour vous' },
            { key: 'trends', label: 'Tendances' },
            { key: 'challenges', label: 'Défis' },
          ]}
        />
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
      >
        {!searching && !query && !sound && !!history.length && (
          <View style={s.section}>
            <View style={s.sectionHeading}>
              <Text style={s.heading}>Recherches récentes</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setHistory([]);
                  void saveSearchHistory(accountId, []).catch(() => {});
                }}
                style={s.clear}
              >
                <Text style={s.accent}>Effacer</Text>
              </Pressable>
            </View>
            <View style={s.tags}>
              {history.slice(0, 6).map(text => (
                <Pressable
                  key={text}
                  accessibilityRole="button"
                  onPress={() => choose(text)}
                  style={s.chip}
                >
                  <Text style={s.chipText}>{text}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.detail}>Sur cet appareil, pour votre compte.</Text>
          </View>
        )}
        {!searching && mode === 'trends' && !sound && (
          <View style={s.section}>
            <View style={s.tags}>
              {(
                [
                  ['africa', 'Afrique'],
                  ['global', 'Monde'],
                  ...(country ? [['country', 'Mon pays'] as const] : []),
                ] as const
              ).map(([key, label]) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: region === key }}
                  onPress={() => setRegion(key)}
                  style={[s.chip, region === key && s.selected]}
                >
                  <Text style={s.chipText}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {!!trends?.hashtags.length && (
              <>
                <Text style={s.heading}>Les conversations du moment</Text>
                <View style={s.tags}>
                  {trends.hashtags.slice(0, 10).map(tag => (
                    <Pressable
                      accessibilityRole="button"
                      key={tag.tag}
                      onPress={() => choose('#' + tag.tag)}
                      style={s.chip}
                    >
                      <Text style={s.accent}>#{tag.tag}</Text>
                      <Text style={s.detail}>
                        {tag.viewers} personnes ont regardé
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </View>
        )}
        {!searching && mode === 'challenges' && !sound && (
          <ActiveChallenges signedIn={signedIn} />
        )}
        {!!sound && (
          <View style={s.section}>
            <Text style={s.heading}>{query}</Text>
            <Text style={s.detail}>Vidéos utilisant ce son</Text>
          </View>
        )}
        {searching &&
          result &&
          (type === 'all' || type === 'creators') &&
          !!result.creators.length && (
            <View style={s.section}>
              <Text style={s.heading}>Profils</Text>
              {result.creators.map(person => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    'Voir le profil de ' +
                    person.displayName +
                    ', @' +
                    person.username
                  }
                  key={person.username}
                  onPress={() => {
                    remember(query);
                    onProfile?.(person.username);
                  }}
                  style={s.person}
                >
                  {person.avatarUrl ? (
                    <Image
                      source={{ uri: person.avatarUrl }}
                      style={s.avatar}
                    />
                  ) : (
                    <View style={[s.avatar, s.initial]}>
                      <Text style={s.accent}>{person.displayName[0]}</Text>
                    </View>
                  )}
                  <View style={s.grow}>
                    <Text style={s.name}>
                      {person.displayName}
                      {person.verified ? ' ✓' : ''}
                    </Text>
                    <Text style={s.detail}>@{person.username}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        {searching &&
          result &&
          (type === 'all' || type === 'hashtags') &&
          !!result.hashtags.length && (
            <View style={s.section}>
              <Text style={s.heading}>Hashtags</Text>
              <View style={s.tags}>
                {result.hashtags.map(tag => (
                  <Pressable
                    accessibilityRole="button"
                    key={tag}
                    onPress={() => choose('#' + tag)}
                    style={s.chip}
                  >
                    <Text style={s.accent}>#{tag}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        {searching &&
          result &&
          (type === 'all' || type === 'sounds') &&
          !!result.sounds?.length && (
            <View style={s.section}>
              <Text style={s.heading}>Musiques et sons</Text>
              {result.sounds.map(item =>
                signedIn ? (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => {
                      remember(query);
                      setQuery(item.label);
                      setSound(item.id);
                    }}
                    style={s.sound}
                  >
                    <Text style={s.name}>♫ {item.label}</Text>
                    <Text style={s.detail}>
                      Voir les vidéos utilisant ce son
                    </Text>
                  </Pressable>
                ) : (
                  <View key={item.id} style={s.sound}>
                    <Text style={s.name}>♫ {item.label}</Text>
                    {onSignIn && (
                      <Pressable accessibilityRole="button" onPress={onSignIn}>
                        <Text style={s.accent}>
                          Se connecter pour découvrir ce son
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ),
              )}
            </View>
          )}
        {(searching
          ? type === 'all' || type === 'videos'
          : mode !== 'challenges' || !!sound) &&
          !!videoItems.length && (
            <VideoGrid items={videoItems} signedIn={signedIn} />
          )}
        {loading && (
          <SurfaceState
            loading
            title={searching ? 'Recherche…' : 'Découverte des contenus…'}
          />
        )}
        {!!error && (
          <SurfaceState
            title="Explorer est temporairement indisponible"
            detail={error}
            retry={() => setAttempt(v => v + 1)}
          />
        )}
        {!loading &&
          !error &&
          searching &&
          result &&
          ((type === 'all' &&
            !result.creators.length &&
            !result.hashtags.length &&
            !result.videos.length &&
            !result.sounds?.length) ||
            (type === 'videos' && !result.videos.length) ||
            (type === 'creators' && !result.creators.length) ||
            (type === 'hashtags' && !result.hashtags.length) ||
            (type === 'sounds' && !result.sounds?.length)) && (
            <SurfaceState
              title="Aucun résultat pour le moment"
              detail="Essayez un autre mot ou élargissez les filtres."
            />
          )}
        {!loading &&
          !error &&
          !searching &&
          mode !== 'challenges' &&
          !videoItems.length && (
            <SurfaceState
              title="De nouvelles histoires arrivent"
              detail="Aucun contenu accessible ne correspond à ces filtres."
            />
          )}
        {!searching && !!cursor && (
          <Pressable
            accessibilityRole="button"
            onPress={() => void more()}
            disabled={loading}
            style={s.more}
          >
            <Text style={s.accent}>Voir plus de vidéos</Text>
          </Pressable>
        )}
      </ScrollView>
      {filtering && (
        <ExplorerFiltersSheet
          value={filters}
          apply={setFilters}
          close={() => setFiltering(false)}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  content: { paddingBottom: spacing.xxl, gap: spacing.md },
  typeBar: { flexGrow: 0, maxHeight: 56 },
  typeContent: {
    gap: spacing.sm,
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: p.surface,
    justifyContent: 'center',
  },
  selected: { backgroundColor: social.accentSurface },
  chipText: { color: p.text, fontSize: 12, fontWeight: '600' },
  section: {
    paddingHorizontal: social.gutter,
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: { color: p.text, ...typography.heading },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  clear: { minHeight: 44, justifyContent: 'center', paddingLeft: spacing.md },
  accent: { color: p.accent, fontSize: 13, fontWeight: '600' },
  detail: { color: p.secondary, ...typography.caption },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  initial: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: social.accentSurface,
  },
  grow: { flex: 1, minWidth: 0 },
  name: { color: p.text, fontSize: 14, fontWeight: '600' },
  sound: {
    minHeight: 64,
    gap: spacing.sm,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: social.divider,
  },
  more: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: social.gutter,
  },
});
