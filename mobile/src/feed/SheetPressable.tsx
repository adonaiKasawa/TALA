import React, { useRef, useState } from 'react';
import { Pressable } from 'react-native';
import type { PressableProps } from 'react-native';

const MOVE_TOLERANCE = 12;
const REPEAT_WINDOW = 400;

/**
 * Pressable for content hosted in a React Native Modal on Android. While the
 * IME is visible the platform skips responder negotiation inside the dialog
 * window, so Pressability never fires even though raw touches are delivered.
 * This keeps Pressable's API and also activates on native touch up, which is
 * the only path that survives that state. Both paths share a short guard so a
 * normal press never triggers the action twice.
 */
export function SheetPressable({
  onPress,
  disabled,
  style,
  ...rest
}: PressableProps) {
  const origin = useRef<{ x: number; y: number } | null>(null);
  const firedAt = useRef(0);
  const [touched, setTouched] = useState(false);
  // Callers of this sheet do not read the gesture event.
  const press = onPress as (() => void) | undefined;

  const activate = (event?: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
    if (disabled) return;
    const now = Date.now();
    if (now - firedAt.current < REPEAT_WINDOW) return;
    firedAt.current = now;
    if (event) onPress?.(event);
  };

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={activate}
      onPressIn={() => setTouched(true)}
      onPressOut={() => setTouched(false)}
      onTouchStart={event => {
        if (disabled) return;
        origin.current = {
          x: event.nativeEvent.pageX,
          y: event.nativeEvent.pageY,
        };
        setTouched(true);
      }}
      onTouchMove={event => {
        const start = origin.current;
        if (!start) return;
        if (
          Math.hypot(
            event.nativeEvent.pageX - start.x,
            event.nativeEvent.pageY - start.y,
          ) > MOVE_TOLERANCE
        ) {
          origin.current = null;
          setTouched(false);
        }
      }}
      onTouchEnd={() => {
        const start = origin.current;
        origin.current = null;
        setTouched(false);
        if (start) {
          const now = Date.now();
          if (now - firedAt.current < REPEAT_WINDOW) return;
          firedAt.current = now;
          if (!disabled) press?.();
        }
      }}
      onTouchCancel={() => {
        origin.current = null;
        setTouched(false);
      }}
      style={
        typeof style === 'function'
          ? state => style({ ...state, pressed: state.pressed || touched })
          : style
      }
    />
  );
}
