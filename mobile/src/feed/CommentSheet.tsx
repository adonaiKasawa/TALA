import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { motion, overlay, palette, radius, spacing } from '../components/theme';
import { useReducedMotion } from '../components/useReducedMotion';
import { Icon } from '../components/Icon';
import { SocialIcon } from '../components/SocialIcon';
import { SheetPressable } from './SheetPressable';
import { CommentRow } from './CommentRow';
import { CommentDialog, type CommentAction } from './CommentDialog';
import type { FeedItem, Send } from './api';

export type Comment = {
  id: string;
  text: string;
  parentId: string | null;
  author: { username: string; displayName?: string };
  canDelete: boolean;
  createdAt?: string;
  pinned?: boolean;
  liked?: boolean;
  likes?: number;
};
type Page = { items: Comment[]; nextCursor: string | null };

/** Replies share the API's chronological cursor with root comments. */
export function CommentSheet({
  item,
  send,
  visible,
  close,
}: {
  item: FeedItem;
  send: Send;
  visible: boolean;
  close: () => void;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const [rows, setRows] = useState<Comment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [reply, setReply] = useState<Comment | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const [posting, setPosting] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<CommentAction | null>(null);
  const translate = useRef(new Animated.Value(height)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const generation = useRef(0);
  const paging = useRef(false);
  const mutating = useRef(new Set<string>());
  const submitting = useRef(false);
  const closing = useRef(false);
  const reduced = useRef(true);
  reduced.current = useReducedMotion();
  const sheetHeight = Math.min(
    height - insets.top - spacing.sm,
    height * (expanded || keyboardTop !== null ? 0.94 : 0.68),
    keyboardTop === null ? height : Math.max(120, keyboardTop - insets.top),
  );
  // One source of truth for keyboard avoidance: lift the sheet by the part of
  // the window the keyboard covers. This works whether the platform resizes
  // the window or overlays it.
  const keyboardInset =
    keyboardTop === null ? 0 : Math.max(0, height - keyboardTop);
  const animatedHeight = useRef(new Animated.Value(sheetHeight)).current;
  useEffect(() => {
    // Height changes reflow the list and keep the composer at the sheet's edge;
    // entrance, dismissal, backdrop and finger tracking use the native driver.
    Animated.timing(animatedHeight, {
      toValue: sheetHeight,
      duration: reduced.current ? 0 : motion.state,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => animatedHeight.stopAnimation();
  }, [animatedHeight, sheetHeight]);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow',
      event => setKeyboardTop(event.endCoordinates.screenY),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardTop(null),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    setExpanded(false);
    translate.setValue(height);
    backdrop.setValue(0);
    Animated.parallel([
      Animated.timing(translate, {
        toValue: 0,
        duration: reduced.current ? 0 : motion.sheet,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: 1,
        duration: reduced.current ? 0 : motion.state,
        useNativeDriver: true,
      }),
    ]).start();
    return () => {
      translate.stopAnimation();
      backdrop.stopAnimation();
    };
    // Window changes resize the sheet without replaying its entrance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, translate, backdrop]);

  const dismiss = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    Animated.parallel([
      Animated.timing(translate, {
        toValue: height,
        duration: reduced.current ? 0 : motion.state,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdrop, {
        toValue: 0,
        duration: reduced.current ? 0 : motion.micro,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) close();
    });
  }, [backdrop, close, height, translate]);

  const load = useCallback(
    async (after?: string) => {
      if (paging.current) return;
      paging.current = true;
      const ticket = generation.current;
      setLoading(true);
      try {
        const page = await send<Page>(
          `/videos/${item.id}/comments${
            after ? '?cursor=' + encodeURIComponent(after) : ''
          }`,
        );
        if (ticket !== generation.current) return;
        setRows(old =>
          after
            ? [
                ...old,
                ...page.items.filter(
                  row => !old.some(previous => previous.id === row.id),
                ),
              ]
            : page.items,
        );
        setCursor(page.nextCursor);
        setError('');
      } catch (failure) {
        if (ticket === generation.current) setError((failure as Error).message);
      } finally {
        if (ticket === generation.current) {
          paging.current = false;
          setLoading(false);
        }
      }
    },
    [item.id, send],
  );

  useEffect(() => {
    generation.current += 1;
    paging.current = false;
    setRows([]);
    setCursor(null);
    setText('');
    setReply(null);
    setError('');
    setCollapsed(new Set());
    setLoading(true);
    setPosting(false);
    setAction(null);
    submitting.current = false;
    mutating.current.clear();
    setPending(new Set());
    return () => {
      generation.current += 1;
    };
  }, [item.id]);
  useEffect(() => {
    if (!visible) return;
    // Deferring also allows Strict Mode's cancelled effect to release ownership.
    const timer = setTimeout(() => {
      load();
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, load]);

  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dy) > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderMove: (_, gesture) => {
      if (gesture.dy > 0) translate.setValue(gesture.dy);
    },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy < -40 || gesture.vy < -0.5) setExpanded(true);
      else if (gesture.dy > sheetHeight * 0.22 || gesture.vy > 0.8) {
        if (expanded) setExpanded(false);
        else {
          dismiss();
          return;
        }
      }
      Animated.timing(translate, {
        toValue: 0,
        duration: reduced.current ? 0 : motion.micro,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    onPanResponderTerminate: () => {
      Animated.timing(translate, {
        toValue: 0,
        duration: reduced.current ? 0 : motion.micro,
        useNativeDriver: true,
      }).start();
    },
  });

  async function mutate(comment: Comment, operation: 'like' | 'delete') {
    if (mutating.current.has(comment.id)) return;
    mutating.current.add(comment.id);
    setPending(new Set(mutating.current));
    const ticket = generation.current;
    try {
      if (operation === 'delete') {
        await send(`/videos/${item.id}/comments/${comment.id}`, 'DELETE');
        if (ticket !== generation.current) return;
        setRows(old =>
          old.filter(
            row => row.id !== comment.id && row.parentId !== comment.id,
          ),
        );
        setReply(old =>
          old?.id === comment.id || old?.parentId === comment.id ? null : old,
        );
      } else {
        await send(
          `/comments/${comment.id}/like`,
          comment.liked ? 'DELETE' : 'PUT',
        );
        if (ticket !== generation.current) return;
        setRows(old =>
          old.map(row =>
            row.id === comment.id
              ? {
                  ...row,
                  liked: !comment.liked,
                  likes: Math.max(
                    0,
                    (row.likes ?? 0) + (comment.liked ? -1 : 1),
                  ),
                }
              : row,
          ),
        );
      }
      setError('');
    } catch (failure) {
      if (ticket === generation.current) setError((failure as Error).message);
    } finally {
      mutating.current.delete(comment.id);
      if (ticket === generation.current) setPending(new Set(mutating.current));
    }
  }

  async function publish() {
    const value = text.trim();
    if (!value || submitting.current) return;
    submitting.current = true;
    setPosting(true);
    const ticket = generation.current;
    try {
      await send(`/videos/${item.id}/comments`, 'POST', {
        text: value,
        ...(reply ? { parentId: reply.id } : {}),
      });
      if (ticket !== generation.current) return;
      setText('');
      setReply(null);
      setError('');
      // Keep submission and refresh errors separate: a refresh failure must never
      // encourage posting the same successful comment twice.
      await load();
    } catch (failure) {
      if (ticket === generation.current) setError((failure as Error).message);
    } finally {
      if (ticket === generation.current) {
        submitting.current = false;
        setPosting(false);
      }
    }
  }

  const { parents, replies, ordered } = useMemo(() => {
    const roots = new Set(rows.filter(row => !row.parentId).map(row => row.id));
    const children = new Map<string, Comment[]>();
    rows.forEach(row => {
      if (row.parentId) {
        const thread = children.get(row.parentId) || [];
        thread.push(row);
        children.set(row.parentId, thread);
      }
    });
    const list = rows
      .filter(row => !row.parentId || !roots.has(row.parentId))
      .flatMap(row => [
        row,
        ...(collapsed.has(row.id) ? [] : children.get(row.id) || []),
      ]);
    return { parents: roots, replies: children, ordered: list };
  }, [rows, collapsed]);
  const requestClose = () => {
    if (action) setAction(null);
    else dismiss();
  };
  const content = (
    <>
      <Animated.View
        style={[StyleSheet.absoluteFill, s.backdrop, { opacity: backdrop }]}
        pointerEvents={action ? 'none' : 'auto'}
        importantForAccessibility={action ? 'no-hide-descendants' : 'auto'}
      >
        <SheetPressable
          style={s.fill}
          accessibilityRole="button"
          accessibilityLabel="Fermer les commentaires"
          onPress={dismiss}
        />
      </Animated.View>
      <Animated.View
        style={[s.sheetFrame, { height: animatedHeight }]}
        pointerEvents={action ? 'none' : 'auto'}
        importantForAccessibility={action ? 'no-hide-descendants' : 'auto'}
      >
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={dismiss}
          style={[
            s.sheet,
            {
              paddingBottom:
                keyboardTop === null
                  ? Math.max(insets.bottom, spacing.sm)
                  : spacing.sm,
              transform: [{ translateY: translate }],
            },
          ]}
        >
          <View {...responder.panHandlers}>
            <SheetPressable
              accessibilityRole="button"
              accessibilityLabel={
                expanded
                  ? 'Réduire les commentaires'
                  : 'Agrandir les commentaires'
              }
              onPress={() => setExpanded(value => !value)}
              style={s.handleTarget}
              hitSlop={{ top: 6, bottom: 8, left: 0, right: 0 }}
            >
              <View style={s.handle} />
            </SheetPressable>
            <View style={s.header}>
              <View style={s.heading}>
                <Text accessibilityRole="header" style={s.title}>
                  Commentaires
                </Text>
                {!loading && cursor === null && rows.length > 0 && (
                  <Text
                    style={s.total}
                    accessibilityLabel={`${rows.length} commentaires`}
                  >
                    {rows.length}
                  </Text>
                )}
              </View>
              <SheetPressable
                accessibilityRole="button"
                accessibilityLabel="Fermer les commentaires"
                hitSlop={4}
                style={({ pressed }) => [s.close, pressed && s.pressed]}
                onPress={dismiss}
              >
                <Icon name="close" size={20} />
              </SheetPressable>
            </View>
          </View>
          {!!error && (
            <View style={s.errorBox}>
              <Text accessibilityRole="alert" style={s.error}>
                {error}
              </Text>
              <SheetPressable
                accessibilityRole="button"
                style={s.textAction}
                onPress={() => {
                  load(cursor || undefined);
                }}
              >
                <Text style={s.actionText}>Réessayer le chargement</Text>
              </SheetPressable>
            </View>
          )}
          <FlatList
            data={ordered}
            keyExtractor={row => row.id}
            ItemSeparatorComponent={Separator}
            keyboardShouldPersistTaps="always"
            keyboardDismissMode="on-drag"
            contentContainerStyle={s.list}
            initialNumToRender={12}
            maxToRenderPerBatch={8}
            ListEmptyComponent={
              loading ? (
                <View style={s.empty}>
                  <ActivityIndicator color={palette.secondary} />
                  <Text style={s.subtitle}>Chargement des commentaires…</Text>
                </View>
              ) : !error ? (
                <View style={s.empty}>
                  <View style={s.emptyIcon}>
                    <SocialIcon name="comment" size={20} />
                  </View>
                  <Text style={s.emptyTitle}>Aucun commentaire</Text>
                  <Text style={s.emptyText}>
                    Un mot sur cette vidéo ? Lancez la conversation.
                  </Text>
                  <SheetPressable
                    accessibilityRole="button"
                    style={s.textAction}
                    onPress={() => input.current?.focus()}
                  >
                    <Text style={s.actionText}>Écrire un commentaire</Text>
                  </SheetPressable>
                </View>
              ) : undefined
            }
            ListFooterComponent={
              cursor ? (
                <SheetPressable
                  accessibilityLabel="Voir plus de commentaires"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: loading }}
                  disabled={loading}
                  onPress={() => {
                    load(cursor);
                  }}
                  style={s.more}
                >
                  {loading ? (
                    <ActivityIndicator color={palette.accent} />
                  ) : (
                    <Text style={s.actionText}>Voir plus de commentaires</Text>
                  )}
                </SheetPressable>
              ) : undefined
            }
            renderItem={({ item: comment }) => (
              <CommentRow
                comment={comment}
                author={item.creator.username}
                parentLoaded={
                  !comment.parentId || parents.has(comment.parentId)
                }
                pending={pending.has(comment.id)}
                replyCount={replies.get(comment.id)?.length || 0}
                expanded={!collapsed.has(comment.id)}
                reply={() => {
                  setReply(comment);
                  input.current?.focus();
                }}
                toggleReplies={() =>
                  setCollapsed(old => {
                    const next = new Set(old);
                    if (next.has(comment.id)) next.delete(comment.id);
                    else next.add(comment.id);
                    return next;
                  })
                }
                like={() => {
                  mutate(comment, 'like');
                }}
                options={() => {
                  Keyboard.dismiss();
                  setAction({ comment, mode: 'options' });
                }}
              />
            )}
          />
          <View style={s.composer}>
            {reply && (
              <View style={s.replyContext}>
                <Text numberOfLines={1} style={s.replyContextText}>
                  Réponse à @{reply.author.username}
                </Text>
                <SheetPressable
                  accessibilityRole="button"
                  accessibilityLabel="Annuler la réponse"
                  style={s.replyClose}
                  onPress={() => setReply(null)}
                >
                  <Icon name="close" size={16} />
                </SheetPressable>
              </View>
            )}
            <View style={s.composerRow}>
              <TextInput
                ref={input}
                accessibilityLabel={
                  reply
                    ? 'Réponse à @' + reply.author.username
                    : 'Votre commentaire'
                }
                placeholder={
                  reply ? 'Votre réponse…' : 'Ajouter un commentaire…'
                }
                placeholderTextColor={palette.secondary}
                style={s.input}
                multiline
                maxLength={1000}
                value={text}
                onChangeText={setText}
                editable={!posting}
              />
              <SheetPressable
                accessibilityRole="button"
                accessibilityLabel="Publier le commentaire"
                accessibilityState={{
                  disabled: !text.trim() || posting,
                  busy: posting,
                }}
                disabled={!text.trim() || posting}
                style={({ pressed }) => [
                  s.send,
                  (!text.trim() || posting) && s.disabled,
                  pressed && s.pressed,
                ]}
                onPress={() => {
                  publish();
                }}
              >
                <View
                  style={[
                    s.sendGlyph,
                    !!text.trim() && !posting && s.sendReady,
                  ]}
                >
                  {posting ? (
                    <ActivityIndicator size="small" color={palette.secondary} />
                  ) : (
                    <Icon
                      name="send"
                      size={18}
                      tone={text.trim() ? 'dark' : 'light'}
                    />
                  )}
                </View>
              </SheetPressable>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </>
  );
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
    >
      <View style={[s.root, { paddingBottom: keyboardInset }]}>
        {content}
        {action && (
          <CommentDialog
            action={action}
            reduced={reduced.current}
            cancel={() => setAction(null)}
            next={() => {
              if (action.mode === 'options')
                setAction({ ...action, mode: 'confirm' });
              else {
                setAction(null);
                mutate(action.comment, 'delete');
              }
            }}
          />
        )}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  fill: { flex: 1 },
  backdrop: { backgroundColor: overlay.scrim },
  // Keep JS-driven height on a separate node from native-driven transforms.
  sheetFrame: { maxHeight: '100%', flexShrink: 1 },
  sheet: {
    flex: 1,
    maxHeight: '100%',
    flexShrink: 1,
    backgroundColor: '#17181c',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },
  handleTarget: { height: 20, alignItems: 'center', justifyContent: 'center' },
  handle: {
    width: 30,
    height: 3,
    borderRadius: 2,
    backgroundColor: palette.controlBorder,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
  heading: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  title: {
    color: palette.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
    flexShrink: 1,
    letterSpacing: -0.2,
  },
  total: {
    color: '#c4c4cb',
    backgroundColor: '#2a2b32',
    borderRadius: 9,
    overflow: 'hidden',
    fontSize: 11,
    lineHeight: 17,
    minWidth: 21,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  subtitle: { color: palette.secondary, fontSize: 12 },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    flexGrow: 1,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 39,
    backgroundColor: '#ffffff14',
  },
  textAction: { minHeight: 32, justifyContent: 'center' },
  actionText: { color: '#e0dbd3', fontWeight: '600', fontSize: 12 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
  },
  emptyIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#27282e',
  },
  emptyTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: palette.secondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  composer: {
    paddingHorizontal: spacing.md,
    paddingTop: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.border,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#23242a',
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.border,
    color: palette.text,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  send: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendGlyph: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#32333a',
  },
  sendReady: { backgroundColor: palette.accent },
  disabled: { opacity: 0.65 },
  pressed: { opacity: 0.65, transform: [{ scale: 0.94 }] },
  replyContext: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    marginBottom: 4,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: radius.control,
    backgroundColor: '#22232a',
  },
  replyContextText: { color: palette.secondary, fontSize: 12, flex: 1 },
  replyClose: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  errorBox: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  error: { color: palette.danger, fontSize: 13 },
});

function Separator() {
  return <View style={s.separator} />;
}
