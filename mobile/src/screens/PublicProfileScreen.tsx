import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { feedRequest } from '../feed/api';
import { palette as p, radius, social, spacing } from '../components/theme';
import {
  ProfileIdentity,
  shareProfile,
  type ProfileOverview,
} from '../social/ProfileIdentity';
import { PeopleSheet } from '../social/PeopleSheet';
import { ProfileStories } from '../social/ProfileStories';
import { ProfileTools } from '../social/ProfileTools';
import {
  RoundAction,
  SocialTabs,
  SurfaceHeader,
  SurfaceState,
} from '../social/Surface';
import { VideoGrid, type GridItem } from './VideoGrid';
import { confirm } from '../components/ui';
import { useProfilePosts } from '../social/useProfilePosts';
export function PublicProfileScreen({
  username,
  signedIn = false,
  onMessage,
  onSignIn,
  onBack,
}: {
  username: string;
  signedIn?: boolean;
  onMessage?: (username: string) => void;
  onSignIn?: () => void;
  onBack?: () => void;
}) {
  const posts = useProfilePosts(username, signedIn);
  const [data, setData] = useState<ProfileOverview | null>(null),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [busy, setBusy] = useState(false),
    [tools, setTools] = useState(false),
    [people, setPeople] = useState<'followers' | 'following' | null>(null),
    [tab, setTab] = useState<'posts' | 'long' | 'reposts'>('posts'),
    [reposts, setReposts] = useState<GridItem[] | null>(null);
  useEffect(() => {
    let active = true;
    setError('');
    setData(null);
    void feedRequest<ProfileOverview>(
      signedIn,
      '/profiles/' + encodeURIComponent(username) + '/overview',
    )
      .then(value => {
        if (active) setData(value);
      })
      .catch(e => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [username, signedIn, attempt]);
  useEffect(() => {
    let active = true;
    if (tab === 'reposts' && data?.canViewContent)
      void feedRequest<{ items: GridItem[] }>(
        signedIn,
        '/profiles/' + encodeURIComponent(username) + '/reposts',
      )
        .then(value => {
          if (active) setReposts(value.items);
        })
        .catch(e => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [username, signedIn, tab, data?.canViewContent, attempt]);
  async function relation(kind: 'follow' | 'block' | 'mute') {
    if (!signedIn) {
      onSignIn?.();
      return;
    }
    if (busy || !data) return;
    if (
      kind === 'block' &&
      !(await confirm(
        'Bloquer ce profil ?',
        'Vous ne pourrez plus échanger ni voir vos contenus respectifs.',
      ))
    )
      return;
    setBusy(true);
    setError('');
    try {
      const active =
        kind === 'follow'
          ? data.relation.following || data.relation.followRequested
          : kind === 'mute'
          ? data.relation.muted
          : data.relation.blocked;
      await feedRequest(
        signedIn,
        '/creators/' + username + '/relations/' + kind,
        active ? 'DELETE' : 'PUT',
      );
      setAttempt(v => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const allPosts = [
    ...new Map(
      [...(data?.items || []), ...posts.extra].map(item => [item.id, item]),
    ).values(),
  ];
  const items =
    tab === 'reposts'
      ? reposts
      : tab === 'long'
      ? allPosts.filter(v => v.kind === 'long')
      : allPosts;
  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        <SurfaceHeader title={'@' + username}>
          {onBack && (
            <RoundAction label="Retour" icon="close" onPress={onBack} />
          )}
          <RoundAction
            label="Partager le profil"
            icon="share"
            onPress={() =>
              void shareProfile(username).catch(e => setError(e.message))
            }
          />
          {signedIn && !!data && !data.own && (
            <RoundAction
              label="Options du profil"
              icon="more"
              onPress={() => setTools(true)}
            />
          )}
        </SurfaceHeader>
        {data ? (
          <>
            <ProfileIdentity
              profile={data.profile}
              counts={data.counts}
              openPeople={data.canViewContent ? setPeople : undefined}
            />
            {!data.own && (
              <View style={s.actions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    data.relation.following
                      ? 'Ne plus suivre'
                      : data.relation.followRequested
                      ? 'Annuler la demande'
                      : 'S’abonner'
                  }
                  disabled={busy}
                  style={[s.primary, busy && s.disabled]}
                  onPress={() => void relation('follow')}
                >
                  <Text style={s.primaryText}>
                    {data.relation.following
                      ? 'Abonné'
                      : data.relation.followRequested
                      ? 'Demande envoyée'
                      : 'S’abonner'}
                  </Text>
                </Pressable>
                {data.canMessage && onMessage && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onMessage(username)}
                    style={s.secondary}
                  >
                    <Text style={s.secondaryText}>Message</Text>
                  </Pressable>
                )}
              </View>
            )}
            {!data.canViewContent ? (
              <SurfaceState
                title="Un espace privé"
                detail={
                  data.relation.followRequested
                    ? 'Votre demande a été envoyée. Vous pourrez découvrir ses publications une fois acceptée.'
                    : 'Abonnez-vous à ce compte pour découvrir ses publications.'
                }
              />
            ) : (
              <>
                <ProfileStories key={username} username={username} signedIn={signedIn} />
                {!!data.pinned.length && tab === 'posts' && (
                  <>
                    <Text style={s.section}>Épinglées</Text>
                    <VideoGrid items={data.pinned} signedIn={signedIn} />
                  </>
                )}
                <SocialTabs
                  value={tab}
                  onChange={setTab}
                  items={[
                    { key: 'posts', label: 'Publications' },
                    { key: 'long', label: 'Vidéos' },
                    { key: 'reposts', label: 'Republiées' },
                  ]}
                />
                {items?.length ? (
                  <VideoGrid items={items} signedIn={signedIn} />
                ) : (
                  <SurfaceState
                    loading={tab === 'reposts' && !reposts}
                    title={
                      tab === 'reposts' && !reposts
                        ? 'Chargement des republications…'
                        : 'Aucun contenu à afficher'
                    }
                    detail="Les publications accessibles de ce profil apparaîtront ici."
                  />
                )}
                {tab !== 'reposts' &&
                  !posts.finished &&
                  (data.counts.videos || 0) > allPosts.length && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Charger les publications suivantes"
                      disabled={posts.busy}
                      onPress={() => void posts.more()}
                      style={s.secondary}
                    >
                      <Text style={s.secondaryText}>
                        {posts.busy
                          ? 'Chargement…'
                          : 'Voir les publications suivantes'}
                      </Text>
                    </Pressable>
                  )}
                {!!posts.error && (
                  <SurfaceState
                    title="La suite des publications est indisponible"
                    detail={posts.error}
                    retry={() => void posts.more()}
                  />
                )}
              </>
            )}
          </>
        ) : (
          !error && <SurfaceState loading title="Ouverture du profil…" />
        )}
        {!!error && (
          <SurfaceState
            title={data ? 'Action indisponible' : 'Profil indisponible'}
            detail={error}
            retry={() => setAttempt(v => v + 1)}
          />
        )}
      </ScrollView>
      {tools && (
        <ProfileTools
          close={() => setTools(false)}
          actions={[
            {
              label: data?.relation.muted
                ? 'Réafficher ce profil'
                : 'Masquer ce profil',
              detail: 'Ajuster les contenus de votre fil',
              run: () => void relation('mute'),
            },
            {
              label: 'Bloquer ce profil',
              detail: 'Gérer les échanges et la visibilité',
              run: () => void relation('block'),
            },
          ]}
        />
      )}
      {people && (
        <PeopleSheet
          username={username}
          kind={people}
          signedIn={signedIn}
          close={() => setPeople(null)}
        />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  content: { paddingBottom: spacing.xxl, gap: spacing.sm },
  actions: {
    paddingHorizontal: social.gutter,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primary: {
    flex: 1,
    minHeight: 48,
    backgroundColor: p.accent,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  primaryText: { color: p.onAccent, fontSize: 13, fontWeight: '700' },
  secondary: {
    flex: 1,
    minHeight: 48,
    backgroundColor: p.raised,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: p.text, fontSize: 13, fontWeight: '600' },
  section: {
    color: p.text,
    fontSize: 16,
    fontWeight: '700',
    padding: social.gutter,
  },
  disabled: { opacity: 0.5 },
});
