import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  findNodeHandle,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { palette } from '../components/theme';
import { SheetPressable } from './SheetPressable';
import type { Comment } from './CommentSheet';

export type CommentAction = { comment: Comment; mode: 'options' | 'confirm' };

export function CommentDialog({
  action,
  reduced,
  cancel,
  next,
}: {
  action: CommentAction;
  reduced: boolean;
  cancel: () => void;
  next: () => void;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const title = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: reduced ? 0 : 130,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [opacity, reduced]);
  useEffect(() => {
    const timer = setTimeout(() => {
      const target = findNodeHandle(title.current);
      if (target) AccessibilityInfo.setAccessibilityFocus(target);
    }, 120);
    return () => clearTimeout(timer);
  }, [action.mode]);
  const confirming = action.mode === 'confirm';
  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.layer, { opacity }]}>
      <SheetPressable
        style={[StyleSheet.absoluteFill, s.backdrop]}
        accessible={false}
        onPress={cancel}
      />
      <View
        style={s.card}
        accessibilityViewIsModal
        onAccessibilityEscape={cancel}
      >
        <Text ref={title} accessibilityRole="header" style={s.title}>
          {confirming ? 'Supprimer ce commentaire ?' : 'Options du commentaire'}
        </Text>
        {confirming ? (
          <Text style={s.copy}>
            {action.comment.parentId
              ? 'Cette réponse sera retirée de la conversation.'
              : 'Le commentaire et ses réponses seront retirés de la conversation.'}
          </Text>
        ) : (
          <Text numberOfLines={2} style={s.copy}>
            @{action.comment.author.username} · {action.comment.text}
          </Text>
        )}
        <View style={s.actions}>
          <SheetPressable
            accessibilityRole="button"
            accessibilityLabel="Annuler"
            onPress={cancel}
            style={({ pressed }) => [s.button, pressed && s.pressed]}
          >
            <Text style={s.cancel}>Annuler</Text>
          </SheetPressable>
          <SheetPressable
            accessibilityRole="button"
            accessibilityLabel={
              confirming
                ? 'Confirmer la suppression'
                : 'Supprimer le commentaire'
            }
            onPress={next}
            style={({ pressed }) => [
              s.button,
              s.destructive,
              pressed && s.pressed,
            ]}
          >
            <Text style={s.deleteText}>Supprimer</Text>
          </SheetPressable>
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  layer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 20,
  },
  backdrop: { backgroundColor: '#000b' },
  card: {
    width: '100%',
    maxWidth: 340,
    padding: 20,
    borderRadius: 18,
    backgroundColor: '#222327',
    borderColor: '#ffffff23',
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  title: {
    color: palette.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  copy: { color: '#c4c4cb', fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  button: {
    flexGrow: 1,
    flexBasis: 94,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#303137',
    paddingHorizontal: 10,
  },
  destructive: { backgroundColor: palette.dangerSurface },
  cancel: { color: palette.text, fontWeight: '600', fontSize: 13 },
  deleteText: { color: palette.danger, fontWeight: '700', fontSize: 13 },
  pressed: { opacity: 0.62 },
});
