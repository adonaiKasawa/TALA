import React, { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { request } from '../services/session';
import { palette } from '../components/theme';
export function NotificationBell({
  signedIn,
  onPress,
  revision = 0,
}: {
  signedIn: boolean;
  onPress: () => void;
  revision?: number;
}) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const load = async () => {
      if (AppState.currentState !== 'active') return;
      try {
        const page = (await request('/me/notifications')) as { unread: number };
        if (alive) setUnread(page.unread);
      } catch {}
    };
    void load();
    const timer = setInterval(() => void load(), 30000),
      sub = AppState.addEventListener('change', () => void load());
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [signedIn, revision]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        'Notifications' +
        (signedIn && unread ? ', ' + unread + ' non lues' : '')
      }
      onPress={onPress}
      style={s.button}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path
          d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"
          stroke="white"
          fill="none"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      {signedIn && unread > 0 && (
        <View style={s.badge}>
          <Text style={s.count}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      )}
    </Pressable>
  );
}
const s = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    right: 0,
    top: 0,
    backgroundColor: palette.accent,
    borderRadius: 10,
    minWidth: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
  },
  count: { color: palette.onAccent, fontSize: 10, fontWeight: '800' },
});
