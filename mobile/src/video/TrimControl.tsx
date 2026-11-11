import React, { useRef, useState } from 'react';
import {
  Text,
  View,
  StyleSheet,
  type GestureResponderEvent,
} from 'react-native';
export function TrimControl({
  duration,
  start,
  end,
  cursor,
  speed = 1,
  onChange,
}: {
  duration: number;
  start: number;
  end: number;
  cursor?: number;
  speed?: number;
  onChange: (start: number, end: number) => void;
}) {
  const track = useRef<React.ComponentRef<typeof View>>(null),
    origin = useRef(0),
    edge = useRef<'start' | 'end'>('start'),
    dragging = useRef(false);
  const live = useRef({ start, end, duration, onChange });
  live.current = { start, end, duration, onChange };
  const precise = (value: number) => value.toFixed(2) + ' s';
  const [width, setWidth] = useState(1);
  function updatePosition(pageX: number) {
    if (!dragging.current) return;
    const {
      start: currentStart,
      end: currentEnd,
      duration: total,
      onChange: change,
    } = live.current;
    const value = Math.max(
      0,
      Math.min(total, ((pageX - origin.current) / width) * total),
    );
    if (edge.current === 'start')
      change(Math.max(0, Math.min(value, currentEnd - 0.25)), currentEnd);
    else
      change(
        currentStart,
        Math.min(total, Math.max(value, currentStart + 0.25)),
      );
  }
  return (
    <View style={s.container}>
      <View style={s.labels}>
        <Text style={s.label}>Début {precise(start / speed)}</Text>
        <Text style={s.label}>Fin {precise(end / speed)}</Text>
      </View>
      <View
        ref={track}
        style={s.track}
        accessible
        onLayout={e => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        accessibilityRole="adjustable"
        accessibilityLabel="Découper la vidéo"
        accessibilityValue={{
          text: `De ${precise(start / speed)} à ${precise(end / speed)}`,
        }}
        accessibilityActions={[
          { name: 'startEarlier', label: 'Reculer le début de 0,5 seconde' },
          { name: 'startLater', label: 'Avancer le début de 0,5 seconde' },
          { name: 'endEarlier', label: 'Reculer la fin de 0,5 seconde' },
          { name: 'endLater', label: 'Avancer la fin de 0,5 seconde' },
        ]}
        onAccessibilityAction={e => {
          const action = e.nativeEvent.actionName;
          const step = 0.5 * speed;
          if (action === 'startEarlier')
            onChange(Math.max(0, start - step), end);
          if (action === 'startLater')
            onChange(Math.min(end - 0.25, start + step), end);
          if (action === 'endEarlier')
            onChange(start, Math.max(start + 0.25, end - step));
          if (action === 'endLater')
            onChange(start, Math.min(duration, end + step));
        }}
        onStartShouldSetResponder={() => duration > 0}
        onResponderGrant={e => {
          const pageX = e.nativeEvent.pageX;
          track.current?.measureInWindow(x => {
            origin.current = x;
            dragging.current = true;
            const value = ((pageX - x) / width) * duration;
            edge.current =
              Math.abs(value - start) < Math.abs(value - end) ? 'start' : 'end';
            updatePosition(pageX);
          });
        }}
        onResponderTerminationRequest={() => false}
        onResponderRelease={() => {
          dragging.current = false;
        }}
        onResponderTerminate={() => {
          dragging.current = false;
        }}
        onResponderMove={(e: GestureResponderEvent) =>
          updatePosition(e.nativeEvent.pageX)
        }
      >
        <View
          pointerEvents="none"
          style={[
            s.selection,
            {
              left: `${(start / (duration || 1)) * 100}%`,
              right: `${(1 - end / (duration || 1)) * 100}%`,
            },
          ]}
        >
          <View style={s.handle}>
            <View style={s.grip} />
          </View>
          <View style={s.handle}>
            <View style={s.grip} />
          </View>
        </View>
        {cursor !== undefined && (
          <View
            pointerEvents="none"
            style={[
              s.cursor,
              {
                left: `${Math.max(
                  0,
                  Math.min(100, (cursor / (duration || 1)) * 100),
                )}%`,
              },
            ]}
          />
        )}
      </View>
      <Text style={s.hint}>Glissez les bords pour choisir l’extrait</Text>
    </View>
  );
}
const s = StyleSheet.create({
  container: { gap: 8 },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 12, color: '#ddd8d0', fontVariant: ['tabular-nums'] },
  track: {
    height: 60,
    backgroundColor: '#242629',
    borderRadius: 10,
    justifyContent: 'center',
  },
  selection: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: '#ffc64b',
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  handle: {
    width: 18,
    height: '100%',
    backgroundColor: '#ffc64b',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grip: {
    width: 2,
    height: 20,
    borderRadius: 1,
    backgroundColor: '#15171a',
  },
  cursor: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    width: 2,
    backgroundColor: '#fff',
  },
  hint: {
    fontSize: 11,
    color: '#a9a8ad',
    textAlign: 'center',
    marginTop: -2,
  },
});
