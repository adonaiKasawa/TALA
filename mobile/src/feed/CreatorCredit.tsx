import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Icon } from '../components/Icon';
import type { FeedItem, Send } from './api';
import { feedStyles as s } from './styles';
import type { VideoSocial } from './useVideoSocial';

export function CreatorCredit({
  author,
  social,
  send,
  open,
}: {
  author: FeedItem['creator'];
  social: VideoSocial;
  send: Send;
  open: () => void;
}) {
  const [avatarError, setAvatarError] = useState(false);
  useEffect(() => setAvatarError(false), [author.avatarUrl]);
  const { summary, busy, act } = social;
  const name = author.displayName?.trim() || author.username;
  const handle = '@' + author.username;
  const hasName = name.toLowerCase() !== author.username.toLowerCase();
  return (
    <View style={s.credit}>
      <Pressable
        style={s.creatorLabel}
        accessibilityRole="button"
        accessibilityLabel={'Profil de ' + handle}
        onPress={open}
      >
        {author.avatarUrl && !avatarError ? (
          <Image
            source={{ uri: author.avatarUrl }}
            style={s.creatorAvatar}
            onError={() => setAvatarError(true)}
          />
        ) : (
          <View style={[s.creatorAvatar, s.creatorAvatarFallback]}>
            <Text style={s.creatorInitial}>
              {name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <View style={s.creditNames}>
          <Text style={s.creator} numberOfLines={1}>
            {hasName ? name : handle}
          </Text>
          {hasName && (
            <Text style={s.creatorHandle} numberOfLines={1}>
              {handle}
            </Text>
          )}
        </View>
      </Pressable>
      {summary?.followRequested && <Text style={s.followPending}>Demandé</Text>}
      {summary &&
        !summary.own &&
        !summary.following &&
        !summary.followRequested && (
          <Pressable
            style={s.followTarget}
            accessibilityRole="button"
            accessibilityLabel={'S’abonner à ' + handle}
            disabled={busy}
            onPress={() =>
              act(() =>
                send(
                  '/creators/' + author.username + '/relations/follow',
                  'PUT',
                ),
              )
            }
          >
            <View style={s.followBadge}>
              <Icon name="plus" size={14} />
            </View>
          </Pressable>
        )}
    </View>
  );
}
