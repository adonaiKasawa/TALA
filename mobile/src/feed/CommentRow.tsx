import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../components/Icon';
import { palette } from '../components/theme';
import { SheetPressable } from './SheetPressable';
import type { Comment } from './CommentSheet';

export function CommentRow({
  comment,
  author,
  pending,
  parentLoaded,
  replyCount,
  expanded,
  reply,
  toggleReplies,
  like,
  options,
}: {
  comment: Comment;
  author: string;
  pending: boolean;
  parentLoaded: boolean;
  replyCount: number;
  expanded: boolean;
  reply: () => void;
  toggleReplies: () => void;
  like: () => void;
  options: () => void;
}) {
  const isReply = !!comment.parentId;
  const isCreator = author === comment.author.username;
  const date =
    comment.createdAt && !Number.isNaN(Date.parse(comment.createdAt))
      ? new Date(comment.createdAt).toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'short',
        })
      : null;
  return (
    <View style={[s.row, isReply && s.reply]}>
      <View
        accessible={false}
        style={[
          s.avatar,
          isReply && s.replyAvatar,
          isCreator && s.creatorAvatar,
        ]}
      >
        <Text style={s.initial}>
          {Array.from(
            comment.author.displayName || comment.author.username,
          )[0]?.toUpperCase()}
        </Text>
      </View>
      <View style={s.body}>
        <View style={s.byline}>
          <Text numberOfLines={1} style={s.username}>
            @{comment.author.username}
          </Text>
          {date && <Text style={s.date}>· {date}</Text>}
          {isCreator && <Text style={s.creator}>Créateur</Text>}
        </View>
        {comment.pinned && <Text style={s.date}>Épinglé</Text>}
        {isReply && !parentLoaded && (
          <Text style={s.date}>En réponse à un commentaire</Text>
        )}
        <Text selectable style={s.copy}>
          {comment.text}
        </Text>
        {(!isReply || replyCount > 0 || comment.canDelete) && (
          <View style={s.actions}>
            {!isReply && (
              <SheetPressable
                accessibilityRole="button"
                onPress={reply}
                style={s.action}
                hitSlop={4}
              >
                <Text style={s.actionText}>Répondre</Text>
              </SheetPressable>
            )}
            {replyCount > 0 && (
              <SheetPressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={toggleReplies}
                style={s.action}
                hitSlop={4}
              >
                <Text style={s.threadText}>
                  {expanded ? 'Masquer' : 'Voir'} {replyCount} réponse
                  {replyCount > 1 ? 's' : ''}
                </Text>
              </SheetPressable>
            )}
            {comment.canDelete && (
              <SheetPressable
                accessibilityRole="button"
                accessibilityLabel={`Options du commentaire de @${comment.author.username}`}
                disabled={pending}
                onPress={options}
                hitSlop={6}
                style={s.options}
              >
                <Icon name="more" size={16} />
              </SheetPressable>
            )}
          </View>
        )}
      </View>
      <SheetPressable
        accessibilityRole="button"
        accessibilityLabel={`${comment.liked ? 'Retirer le like du commentaire' : 'Aimer le commentaire'} de @${comment.author.username}`}
        accessibilityState={{ selected: !!comment.liked, disabled: pending }}
        disabled={pending}
        onPress={like}
        style={({ pressed }) => [s.like, pressed && s.pressed]}
      >
        <Svg
          width={17}
          height={17}
          viewBox="0 0 24 24"
          accessibilityElementsHidden
        >
          <Path
            d="M20.7 5.6a5 5 0 0 0-7.1 0L12 7.2l-1.6-1.6a5 5 0 0 0-7.1 7.1l8.7 8.2 8.7-8.2a5 5 0 0 0 0-7.1Z"
            fill={comment.liked ? '#ff667c' : 'none'}
            stroke={comment.liked ? '#ff667c' : '#c6c6ca'}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
        </Svg>
        {(comment.likes ?? 0) > 0 && (
          <Text style={s.count}>{comment.likes}</Text>
        )}
      </SheetPressable>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingVertical: 9,
  },
  reply: {
    marginLeft: 16,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: '#55565d',
    paddingLeft: 10,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#34353d',
  },
  replyAvatar: { width: 24, height: 24, borderRadius: 12 },
  creatorAvatar: { backgroundColor: '#4a382b' },
  initial: { color: '#fff3e5', fontSize: 12, fontWeight: '700' },
  body: { flex: 1, minWidth: 0 },
  byline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 5,
    rowGap: 0,
  },
  username: {
    color: palette.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    flexShrink: 1,
  },
  date: { color: '#a6a6ae', fontSize: 11, lineHeight: 16 },
  creator: {
    color: '#d8c9b7',
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '600',
  },
  copy: { color: '#f2f0ef', fontSize: 14, lineHeight: 20, marginTop: 1 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 12,
    marginTop: 1,
  },
  action: { minHeight: 30, justifyContent: 'center' },
  actionText: {
    color: '#b1b1b9',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  threadText: {
    color: '#e0dbd3',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  options: {
    minWidth: 30,
    minHeight: 30,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.64,
  },
  like: {
    width: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
    marginRight: -8,
  },
  count: { color: '#c1c1c8', fontSize: 10, lineHeight: 13 },
  pressed: { opacity: 0.6 },
});
