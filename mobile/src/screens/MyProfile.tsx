import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { request } from '../services/session';
import { ProfileScreen } from './ProfileScreen';
import { VideoGrid, type GridItem } from './VideoGrid';
import {
  ProfileIdentity,
  shareProfile,
  type ProfileOverview,
} from '../social/ProfileIdentity';
import { PeopleSheet } from '../social/PeopleSheet';
import { ProfileStories } from '../social/ProfileStories';
import {
  PrivateCollections,
  ProfilePins,
  ProfileTools,
} from '../social/ProfileTools';
import {
  RoundAction,
  SocialTabs,
  SurfaceHeader,
  SurfaceState,
} from '../social/Surface';
import {
  palette as p,
  radius,
  social,
  spacing,
  typography,
} from '../components/theme';
import type { Profile } from '../types';
type Library = {
  items: GridItem[];
  stats: {
    videos: number;
    reposts: number;
    favorites: number;
    followers: number;
    following: number;
  };
};
type Tab = 'videos' | 'long' | 'reposts' | 'favorites';
export function MyProfile({
  profile,
  reload,
  account,
  preview,
  library,
  creator,
  billing,
}: {
  profile: Profile | null;
  reload: () => Promise<void>;
  account: () => void;
  preview: () => void;
  library: () => void;
  creator?: () => void;
  billing?: () => void;
}) {
  const [editing, setEditing] = useState(false),
    [tab, setTab] = useState<Tab>('videos'),
    [data, setData] = useState<Library | null>(null),
    [overview, setOverview] = useState<ProfileOverview | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [attempt, setAttempt] = useState(0),
    [tools, setTools] = useState(false),
    [collections, setCollections] = useState(false),
    [pins, setPins] = useState(false),
    [people, setPeople] = useState<
      'followers' | 'following' | 'requests' | null
    >(null);
  const refresh = useCallback(() => setAttempt(v => v + 1), []);
  useEffect(() => {
    let active = true;
    if (!profile) return;
    setLoading(true);
    setError('');
    setData(null);
    void request('/me/library?tab=' + (tab === 'long' ? 'videos' : tab))
      .then(value => {
        if (active) setData(value as Library);
      })
      .catch(e => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, tab, attempt]);
  useEffect(() => {
    let active = true;
    if (profile)
      void request('/profiles/' + profile.username + '/overview')
        .then(value => {
          if (active) setOverview(value as ProfileOverview);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile, attempt]);
  if (!profile || editing)
    return (
      <View style={s.screen}>
        {profile && (
          <SurfaceHeader title="Modifier le profil">
            <RoundAction
              label="Retour au profil"
              icon="close"
              onPress={() => setEditing(false)}
            />
          </SurfaceHeader>
        )}
        <ProfileScreen
          profile={profile}
          reload={async () => {
            await reload();
            setEditing(false);
          }}
          preview={preview}
        />
      </View>
    );
  const items =
    tab === 'long'
      ? data?.items.filter(item => item.kind === 'long')
      : tab === 'videos' && overview?.pinned.length
      ? data?.items.filter(
          item => !overview.pinned.some(pinned => pinned.id === item.id),
        )
      : data?.items;
  return (
    <View style={s.screen}>
      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <SurfaceHeader title={'@' + profile.username}>
          <RoundAction
            label="Partager mon profil"
            icon="share"
            onPress={() =>
              void shareProfile(profile.username).catch(e =>
                setError(e.message),
              )
            }
          />
          <RoundAction
            label="Outils du profil"
            icon="more"
            onPress={() => setTools(true)}
          />
          <RoundAction
            label="Paramètres du compte"
            icon="settings"
            onPress={account}
          />
        </SurfaceHeader>
        <ProfileIdentity
          profile={{ ...profile, verified: overview?.profile.verified }}
          counts={{
            videos: data?.stats.videos ?? null,
            followers: data?.stats.followers ?? null,
            following: data?.stats.following ?? null,
          }}
          openPeople={setPeople}
        />
        <View style={s.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Modifier le profil"
            style={s.primaryAction}
            onPress={() => setEditing(true)}
          >
            <Text style={s.primaryText}>Modifier le profil</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={s.secondaryAction}
            onPress={preview}
          >
            <Text style={s.secondaryText}>Voir mon profil public</Text>
          </Pressable>
        </View>
        <ProfileStories key={profile.username} username={profile.username} signedIn owner />
        <View style={s.ownerTools}>
          {creator && (
            <Pressable
              accessibilityRole="button"
              onPress={creator}
              style={s.tool}
            >
              <Text style={s.toolText}>Creator Studio</Text>
              <Text style={s.toolDetail}>Contenus et audience</Text>
            </Pressable>
          )}
          {billing && (
            <Pressable
              accessibilityRole="button"
              onPress={billing}
              style={s.tool}
            >
              <Text style={s.toolText}>Monétisation</Text>
              <Text style={s.toolDetail}>Paiements et revenus</Text>
            </Pressable>
          )}
        </View>
        <View style={s.quickLinks}>
          <Pressable
            accessibilityRole="button"
            onPress={library}
            style={s.quickLink}
          >
            <Text style={s.quickText}>Brouillons</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setCollections(true)}
            style={s.quickLink}
          >
            <Text style={s.quickText}>Collections privées</Text>
          </Pressable>
        </View>
        {!!overview?.pinned.length && tab === 'videos' && (
          <>
            <View style={s.section}>
              <Text style={s.heading}>Épinglées</Text>
            </View>
            <VideoGrid items={overview.pinned} signedIn />
          </>
        )}
        <SocialTabs
          value={tab}
          onChange={setTab}
          items={[
            { key: 'videos', label: 'Publications' },
            { key: 'long', label: 'Vidéos' },
            { key: 'reposts', label: 'Republiées' },
            { key: 'favorites', label: 'Favoris' },
          ]}
        />
        {tab === 'favorites' && (
          <Text style={s.privacy}>Vos favoris restent privés.</Text>
        )}
        {loading ? (
          <SurfaceState loading title="Chargement de vos contenus…" />
        ) : error ? (
          <SurfaceState
            title="Vos contenus ne sont pas disponibles"
            detail={error}
            retry={refresh}
          />
        ) : items?.length ? (
          <VideoGrid items={items} signedIn />
        ) : tab === 'videos' && overview?.pinned.length ? null : (
          <SurfaceState
            title={
              tab === 'favorites'
                ? 'Gardez vos coups de cœur'
                : tab === 'reposts'
                ? 'Faites circuler les histoires'
                : tab === 'long'
                ? 'Vos vidéos longues, ici'
                : 'Votre profil prend vie ici'
            }
            detail={
              tab === 'favorites'
                ? 'Enregistrez une vidéo pour la retrouver dans vos favoris.'
                : tab === 'reposts'
                ? 'Les vidéos que vous republiez apparaîtront ici.'
                : 'Vos vidéos publiées apparaîtront dans cette grille.'
            }
          />
        )}
      </ScrollView>
      {tools && (
        <ProfileTools
          close={() => setTools(false)}
          actions={[
            {
              label: 'Actualiser le profil',
              detail: 'Recharger vos contenus et statistiques',
              run: refresh,
            },
            {
              label: 'Mes brouillons',
              detail: 'Reprendre un montage ou un import',
              run: library,
            },
            {
              label: 'Collections privées',
              detail: 'Retrouver vos vidéos regroupées',
              run: () => setCollections(true),
            },
            {
              label: 'Publications épinglées',
              detail: 'Choisir les vidéos affichées en tête du profil',
              run: () => setPins(true),
            },
            {
              label: 'Demandes d’abonnement',
              detail: 'Accepter ou refuser les demandes reçues',
              run: () => setPeople('requests'),
            },
            {
              label: 'Compte et confidentialité',
              detail: 'Protéger vos accès et vos informations',
              run: account,
            },
          ]}
        />
      )}
      {collections && (
        <PrivateCollections close={() => setCollections(false)} />
      )}
      {pins && (
        <ProfilePins
          pinned={overview?.pinned || []}
          close={() => setPins(false)}
          changed={refresh}
        />
      )}
      {!!people && (
        <PeopleSheet
          username={profile.username}
          kind={people}
          signedIn
          onFollowersChange={refresh}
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
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: social.gutter,
  },
  primaryAction: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: p.accent,
    paddingHorizontal: spacing.sm,
  },
  primaryText: { color: p.onAccent, fontSize: 13, fontWeight: '700' },
  secondaryAction: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: p.raised,
    paddingHorizontal: spacing.sm,
  },
  secondaryText: { color: p.text, fontSize: 12, fontWeight: '600' },
  ownerTools: {
    marginHorizontal: social.gutter,
    marginTop: spacing.sm,
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: social.divider,
    borderRadius: radius.control,
  },
  tool: { flex: 1, padding: spacing.md, minHeight: 68, gap: spacing.xs },
  toolText: { color: p.text, fontWeight: '700', fontSize: 13 },
  toolDetail: { color: p.secondary, fontSize: 11 },
  quickLinks: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: social.gutter,
  },
  quickLink: {
    paddingHorizontal: spacing.md,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: p.surface,
  },
  quickText: { color: p.secondary, fontSize: 12, fontWeight: '600' },
  section: { paddingHorizontal: social.gutter, paddingTop: spacing.md },
  heading: { color: p.text, ...typography.heading },
  privacy: {
    color: p.secondary,
    fontSize: 12,
    paddingHorizontal: social.gutter,
    paddingVertical: spacing.sm,
  },
});
