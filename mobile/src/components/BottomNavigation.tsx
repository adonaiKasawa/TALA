import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Icon } from './Icon';
import { palette, radius, touch } from './theme';

const destinations = [
  ['feed', 'Accueil', 'home'],
  ['search', 'Explorer', 'search'],
  ['videos', 'Créer', 'plus'],
  ['inbox', 'Réception', 'messages'],
  ['profile', 'Profil', 'user'],
] as const;

export function BottomNavigation({
  screen,
  navigate,
  unread = 0,
}: {
  screen: string;
  navigate: (screen: string) => void;
  unread?: number;
}) {
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboard(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboard(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (keyboard) return null;
  const compact = screen === 'feed';
  return (
    <View
      style={[s.bar, compact && s.feedBar]}
      accessibilityLabel="Navigation principale"
    >
      {destinations.map(([target, label, icon]) => {
        const selected =
          screen === target ||
          (target === 'inbox' &&
            ['messages', 'notifications'].includes(screen));
        const create = target === 'videos';
        return (
          <Pressable
            key={target}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityHint={
              target === 'inbox' && unread > 0
                ? `${unread} éléments non lus`
                : undefined
            }
            accessibilityState={{ selected }}
            onPress={() => navigate(target)}
            style={({ pressed }) => [
              s.item,
              compact && s.feedItem,
              pressed && s.pressed,
            ]}
          >
            <View
              style={[
                s.icon,
                compact && s.feedIcon,
                create && s.create,
                compact && create && s.feedCreate,
                compact && !selected && !create && s.feedInactive,
              ]}
            >
              <Icon
                name={icon}
                size={compact ? 22 : 24}
                tone={
                  create ? 'dark' : selected && !compact ? 'accent' : 'light'
                }
              />
            </View>
            {target === 'inbox' && unread > 0 && (
              <Text style={s.badge}>{unread > 99 ? '99+' : unread}</Text>
            )}
            <Text
              maxFontSizeMultiplier={1.4}
              style={[s.label, selected && (compact ? s.feedActive : s.active)]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 2,
    right: '22%',
    backgroundColor: palette.accent,
    color: palette.onAccent,
    borderRadius: 10,
    paddingHorizontal: 4,
    minWidth: 18,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
  },
  bar: {
    flexDirection: 'row',
    flexShrink: 0,
    backgroundColor: palette.background,
    borderTopColor: palette.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  item: {
    flex: 1,
    minWidth: 0,
    minHeight: touch.minimum + 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  icon: {
    height: 30,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  create: { backgroundColor: palette.accent, borderRadius: radius.control },
  label: {
    color: palette.secondary,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  active: { color: palette.accent },
  feedBar: {
    paddingVertical: 0,
    backgroundColor: '#0b0c0d',
    borderTopWidth: 0,
  },
  feedItem: { minHeight: touch.minimum, paddingVertical: 3, gap: 1 },
  feedIcon: { height: 23, minWidth: 38 },
  feedCreate: { borderRadius: 8 },
  feedInactive: { opacity: 0.65 },
  feedActive: { color: palette.text },
  pressed: { opacity: 0.65 },
});
