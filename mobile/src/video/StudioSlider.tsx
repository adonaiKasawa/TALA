import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function StudioSlider({
  label,
  value,
  min = 0,
  max = 1,
  change,
  disabled = false,
  format = v => v.toFixed(2),
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  change: (value: number) => void;
  disabled?: boolean;
  format?: (value: number) => string;
}) {
  const [width, setWidth] = useState(1);
  const origin = useRef(0);
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const fraction = Math.max(0, Math.min(1, (value - min) / Math.max(.000001, max - min)));
  const update = (x: number) =>
    change(
      Math.max(
        min,
        Math.min(max, min + ((x - origin.current) / width) * (max - min)),
      ),
    );
  return (
    <View style={[s.root, disabled && { opacity: .45 }]}>
      <View style={s.row}>
        <Text style={s.label}>{label}</Text>
        <Text style={s.value}>{format(value)}</Text>
      </View>
      <View
        ref={track}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        accessibilityValue={{ min, max, now: value, text: format(value) }}
        accessibilityActions={disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={e =>
          change(
            Math.max(
              min,
              Math.min(
                max,
                value +
                  ((e.nativeEvent.actionName === 'increment' ? 1 : -1) *
                    (max - min)) /
                    20,
              ),
            ),
          )
        }
        onLayout={e => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => !disabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => {
          const pageX = e.nativeEvent.pageX;
          track.current?.measureInWindow(x => {
            origin.current = x;
            update(pageX);
          });
        }}
        onResponderMove={e => update(e.nativeEvent.pageX)}
        style={s.target}
      >
        <View pointerEvents="none" style={s.track}>
          <View
            style={[
              s.fill,
              { width: `${fraction * 100}%` },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[s.thumb, { left: `${fraction * 100}%` }]}
        />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  root: { paddingHorizontal: 16, gap: 0 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: '#eee9df', fontSize: 12 },
  value: { color: '#ffc64b', fontSize: 12, fontVariant: ['tabular-nums'] },
  target: { height: 44, justifyContent: 'center', marginHorizontal: 10 },
  track: { height: 3, backgroundColor: '#45464c', borderRadius: 2 },
  fill: { height: 3, backgroundColor: '#ffc64b' },
  thumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    backgroundColor: '#f4eee4',
  },
});
