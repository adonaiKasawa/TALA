import React from 'react';
import {
  Image,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  palette as p,
  radius,
  social,
  spacing,
  touch,
  typography,
} from '../components/theme';
import { publicWebOrigin } from '../config';

export type PublicIdentity = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isPrivate: boolean;
  verified?: boolean;
  category?: string;
  location?: string;
  bio?: string;
  links?: { label: string; url: string }[];
};
export type ProfileOverview = {
  profile: PublicIdentity;
  own: boolean;
  relation: {
    following: boolean;
    followRequested: boolean;
    blocked: boolean;
    muted: boolean;
    restricted: boolean;
  };
  canViewContent: boolean;
  canMessage: boolean;
  counts: {
    videos: number | null;
    followers: number | null;
    following: number | null;
  };
  pinned: import('../screens/VideoGrid').GridItem[];
  items: import('../screens/VideoGrid').GridItem[];
};
export const shareProfile = (username: string) =>
  Share.share({
    message: publicWebOrigin
      ? `${publicWebOrigin}/profil/${encodeURIComponent(username)}`
      : `Retrouvez @${username} sur TALA.`,
  });
export function ProfileIdentity({
  profile,
  counts,
  openPeople,
}: {
  profile: PublicIdentity;
  counts: {
    videos: number | null;
    followers: number | null;
    following: number | null;
  };
  openPeople?: (kind: 'followers' | 'following') => void;
}) {
  return (
    <View style={s.identity}>
      <View style={s.hero}>
        {profile.avatarUrl ? (
          <Image
            accessibilityLabel={'Photo de ' + profile.displayName}
            source={{ uri: profile.avatarUrl }}
            style={s.avatar}
          />
        ) : (
          <View style={[s.avatar, s.initial]}>
            <Text style={s.letter}>
              {profile.displayName.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={s.stats}>
          {(
            [
              ['videos', 'Publications'],
              ['followers', 'Abonnés'],
              ['following', 'Abonnements'],
            ] as const
          ).map(([key, label]) => {
            const content = (
              <>
                <Text style={s.count}>
                  {counts[key] === null
                    ? '—'
                    : new Intl.NumberFormat('fr-FR', {
                        notation: 'compact',
                        maximumFractionDigits: 1,
                      }).format(counts[key]!)}
                </Text>
                <Text style={s.statLabel}>{label}</Text>
              </>
            );
            return key !== 'videos' && openPeople && counts[key] !== null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${counts[key]} ${label}`}
                key={key}
                style={s.stat}
                onPress={() => openPeople(key)}
              >
                {content}
              </Pressable>
            ) : (
              <View key={key} style={s.stat}>
                {content}
              </View>
            );
          })}
        </View>
      </View>
      <View style={s.nameRow}>
        <Text style={s.name}>{profile.displayName}</Text>
        {profile.verified && (
          <Text accessibilityLabel="Compte vérifié" style={s.verified}>
            ✓
          </Text>
        )}
      </View>
      {!!(profile.category || profile.location) && (
        <Text style={s.metadata}>
          {[profile.category, profile.location].filter(Boolean).join(' · ')}
        </Text>
      )}
      {!!profile.bio && <Text style={s.bio}>{profile.bio}</Text>}
      {(profile.links || []).map(link => (
        <Pressable
          key={link.url}
          accessibilityRole="link"
          accessibilityLabel={link.label}
          onPress={() => void Linking.openURL(link.url)}
          style={s.link}
        >
          <Text numberOfLines={1} style={s.linkText}>
            {link.label || link.url} ↗
          </Text>
        </Pressable>
      ))}
      {profile.isPrivate && <Text style={s.private}>Compte privé</Text>}
    </View>
  );
}
const s = StyleSheet.create({
  identity: {
    paddingHorizontal: social.gutter,
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: social.avatar,
    height: social.avatar,
    borderRadius: social.avatar / 2,
    backgroundColor: social.accentSurface,
  },
  initial: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: p.accent, fontSize: 30, fontWeight: '800' },
  stats: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stat: {
    flex: 1,
    minWidth: 0,
    minHeight: touch.minimum,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs,
  },
  count: { color: p.text, fontSize: 19, fontWeight: '800' },
  statLabel: { color: p.secondary, fontSize: 10, lineHeight: 15 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { color: p.text, ...typography.heading },
  verified: {
    color: p.background,
    backgroundColor: p.accent,
    borderRadius: radius.pill,
    textAlign: 'center',
    width: 18,
    height: 18,
    fontWeight: '800',
    fontSize: 12,
  },
  metadata: { color: p.secondary, ...typography.caption },
  bio: { color: p.text, ...typography.body },
  link: { minHeight: 32, justifyContent: 'center' },
  linkText: { color: p.accent, fontSize: 13, fontWeight: '600' },
  private: { color: p.secondary, fontSize: 12 },
});
