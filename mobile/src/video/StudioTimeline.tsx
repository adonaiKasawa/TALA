import React, { memo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  projectDuration,
  projectTimeline,
  type StudioClip,
} from './studio-project';
import {
  timeLabel,
  transitionLabel,
  type Transition,
  type ClipEdit,
} from './editing';
import { TrimControl } from './TrimControl';
import { precisionLabel, tickInterval } from './precision';

type Props = {
  clips: StudioClip[];
  selected: number;
  transition: Transition;
  transitionDuration?: number;
  time: number;
  trimming: boolean;
  compact?: boolean;
  seek: (time: number) => void;
  pause?: () => void;
  select: (index: number) => void;
  move: (index: number, delta: number) => void;
  remove: (index: number) => void;
  trim: (start: number, end: number) => void;
  add: () => void;
  junction: (index: number) => void;
};
export const StudioTimeline = memo(function StudioTimeline(p: Props) {
  const [zoom, setZoom] = useState(1),
    [drag, setDrag] = useState<number | null>(null);
  const origin = useRef(0),
    dragOrigin = useRef(0);
  const ruler = useRef<React.ComponentRef<typeof View>>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(0), [pinching, setPinching] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pinch = useRef({ distance: 1, zoom: 1 });
  const timeline = projectTimeline(
    p.clips.map(c => c.edit),
    p.transition,
    p.transitionDuration,
  );
  const total = projectDuration(
    p.clips.map(c => c.edit),
    p.transition,
    p.transitionDuration,
  );
  const viewport = useWindowDimensions().width;
  const pixels = (Math.max(200, viewport - 120) / Math.max(1, total)) * zoom;
  // Very short clips retain a 44 dp selection target without distorting time coordinates.
  const width = Math.max(44, total * pixels);
  const scale = total > 0 ? width / total : pixels;
  const interval = tickInterval(scale);
  const firstTick = Math.max(0, Math.floor(scrollOffset / scale / interval));
  function resize(next: number) {
    const value = Math.max(1, Math.min(64, Math.round(next * 8) / 8));
    setZoom(value);
    requestAnimationFrame(() => scroll.current?.scrollTo({ x: Math.max(0, p.time * (scale / zoom * value) - viewport / 2), animated: false }));
  }
  const clip = p.clips[p.selected];
  function confirmRemove(index: number) {
    if (p.clips.length < 2) return;
    Alert.alert(
      `Supprimer le clip ${index + 1} ?`,
      'Le clip sera retiré du montage. Vous pourrez annuler cette action.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => p.remove(index),
        },
      ],
    );
  }
  function scrub(x: number) {
    p.seek(Math.max(0, Math.min(total, (x - origin.current) / scale)));
  }
  return (
    <View style={s.root}
      onMoveShouldSetResponderCapture={event => event.nativeEvent.touches.length >= 2}
      onResponderGrant={event => { const [a, b] = event.nativeEvent.touches; if (!b) return; pinch.current = { distance: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)), zoom }; setPinching(true); p.pause?.(); }}
      onResponderMove={event => { const [a, b] = event.nativeEvent.touches; if (b) resize(pinch.current.zoom * Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) / pinch.current.distance); }}
      onResponderRelease={() => setPinching(false)} onResponderTerminate={() => setPinching(false)}>
      <View style={[s.heading, p.compact && s.hidden]}>
        <Text style={s.clock}>
          MONTAGE <Text style={s.dim}>· {total.toFixed(3)} s</Text>
        </Text>
        <View style={s.row}>
          <Pressable
            style={s.small}
            accessibilityRole="button"
            accessibilityLabel="Réduire la timeline"
            onPress={() => { p.pause?.(); resize(zoom / 2); }}
          >
            <Text style={s.white}>−</Text>
          </Pressable>
          <Text style={s.dim}>{zoom}×</Text>
          <Pressable
            style={s.small}
            accessibilityRole="button"
            accessibilityLabel="Agrandir la timeline"
            onPress={() => { p.pause?.(); resize(zoom * 2); }}
          >
            <Text style={s.white}>＋</Text>
          </Pressable>
        </View>
      </View>
      <Text style={[s.dim, p.compact && s.hidden]}>Curseur {precisionLabel(p.time)} · Pincez pour zoomer</Text>
      <ScrollView
        style={p.compact && s.hidden}
        ref={scroll}
        horizontal
        scrollEnabled={drag === null && !scrubbing && !pinching}
        onScroll={event => setScrollOffset(event.nativeEvent.contentOffset.x)}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.scroll}
      >
        <View style={{ width, height: 106 }}>
          <View
            ref={ruler}
            style={s.ruler}
            accessibilityLabel="Position dans le montage"
            accessibilityRole="adjustable"
            accessibilityValue={{ min: 0, max: total, now: p.time }}
            accessibilityActions={[
              { name: 'increment' },
              { name: 'decrement' },
            ]}
            onAccessibilityAction={e =>
              p.seek(
                Math.max(
                  0,
                  Math.min(
                    total,
                    p.time +
                      (e.nativeEvent.actionName === 'increment' ? 1 : -1) * Math.min(.5, interval / 5),
                  ),
                ),
              )
            }
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={e => {
              const pageX = e.nativeEvent.pageX;
              setScrubbing(true);
              ruler.current?.measureInWindow(x => {
                origin.current = x;
                scrub(pageX);
              });
            }}
            onResponderMove={e => scrub(e.nativeEvent.pageX)}
            onResponderRelease={() => setScrubbing(false)}
            onResponderTerminate={() => setScrubbing(false)}
          >
            {Array.from(
              {
                length: Math.min(40, Math.ceil(viewport / (interval * scale)) + 3),
              },
              (_, i) => {
                const seconds = (firstTick + i) * interval;
                if (seconds > total) return null;
                return (
                  <Text
                    key={i}
                    pointerEvents="none"
                    style={[s.tick, { left: seconds * scale }]}
                  >
                    {interval < 1 ? precisionLabel(seconds) : timeLabel(seconds)}
                  </Text>
                );
              },
            )}
          </View>
          {timeline.map((part, index) => (
            <ClipTile
              key={p.clips[index].path}
              clip={p.clips[index]}
              index={index}
              selected={index === p.selected}
              dragging={drag === index}
              left={part.start * scale}
              width={Math.max(26, part.duration * scale)}
              select={() => p.select(index)}
              remove={() => confirmRemove(index)}
              start={x => {
                dragOrigin.current = x;
                setDrag(index);
              }}
              end={x => {
                if (drag !== index) return;
                const target = timeline.findIndex(
                  t =>
                    x - dragOrigin.current + part.start * scale <
                    (t.start + t.duration / 2) * scale,
                );
                const to = target < 0 ? timeline.length - 1 : target;
                setDrag(null);
                p.move(index, to - index);
              }}
              cancel={() => setDrag(null)}
              move={delta => p.move(index, delta)}
            />
          ))}
          {timeline.slice(1).map(part => (
            <Pressable
              key={'junction' + part.index}
              accessibilityRole="button"
              accessibilityLabel={`Transition ${part.index} : ${transitionLabel(
                p.transition,
              ).toLowerCase()}`}
              onPress={() => p.junction(part.index)}
              hitSlop={10}
              style={[s.junction, { left: part.start * scale - 12 }]}
            >
              <Text style={s.junctionGlyph}>
                {p.transition === 'cut' ? '+' : '⋈'}
              </Text>
            </Pressable>
          ))}
          <View
            pointerEvents="none"
            style={[s.playhead, { left: Math.min(width - 2, p.time * scale) }]}
          >
            <View style={s.head} />
          </View>
        </View>
        <Pressable
          style={s.add}
          accessibilityRole="button"
          accessibilityLabel="Ajouter des clips"
          disabled={p.clips.length >= 10}
          onPress={p.add}
        >
          <Text style={s.white}>＋</Text>
        </Pressable>
      </ScrollView>
      {p.trimming && clip && (
        <View style={s.trim}>
          <TrimControl
            compact={p.compact}
            duration={clip.duration}
            start={clip.edit.start}
            end={clip.edit.end}
            speed={clip.edit.speed}
            onChange={p.trim}
            zoom={zoom}
            thumbnails={clip.thumbnails}
          />
        </View>
      )}
      <View style={[s.caption, p.compact && s.hidden]}>
        <Text style={s.dim}>
          Clip {p.selected + 1} ·{' '}
          {clip
            ? ((clip.edit.end - clip.edit.start) / clip.edit.speed).toFixed(2)
            : '0'}{' '}
          s
        </Text>
        <Pressable
          style={s.delete}
          accessibilityRole="button"
          accessibilityLabel={`Supprimer le clip ${p.selected + 1}`}
          disabled={p.clips.length < 2}
          onPress={() => confirmRemove(p.selected)}
        >
          <Text style={p.clips.length > 1 ? s.dim : s.disabled}>Supprimer</Text>
        </Pressable>
      </View>
    </View>
  );
});

function ClipTile({
  clip,
  index,
  selected,
  dragging,
  left,
  width,
  select,
  start,
  end,
  cancel,
  move,
  remove,
}: {
  clip: StudioClip;
  index: number;
  selected: boolean;
  dragging: boolean;
  left: number;
  width: number;
  select: () => void;
  start: (x: number) => void;
  end: (x: number) => void;
  cancel: () => void;
  move: (delta: number) => void;
  remove: () => void;
}) {
  const held = useRef(false),
    begin = useRef(0);
  const [delta, setDelta] = useState(0);
  const cells = Math.min(8, Math.max(1, Math.ceil(width / 44)));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Clip ${index + 1}, ${(
        (clip.edit.end - clip.edit.start) /
        clip.edit.speed
      ).toFixed(2)} secondes`}
      accessibilityState={{ selected }}
      accessibilityHint="Maintenez puis glissez pour réorganiser"
      accessibilityActions={[
        { name: 'earlier', label: 'Avancer' },
        { name: 'later', label: 'Reculer' },
        { name: 'delete', label: 'Supprimer' },
      ]}
      onAccessibilityAction={e =>
        e.nativeEvent.actionName === 'delete'
          ? remove()
          : move(e.nativeEvent.actionName === 'earlier' ? -1 : 1)
      }
      delayLongPress={350}
      hitSlop={9}
      onPressIn={() => {
        held.current = false;
      }}
      onPress={() => {
        if (!held.current) select();
      }}
      onLongPress={e => {
        held.current = true;
        begin.current = e.nativeEvent.pageX;
        start(begin.current);
      }}
      onTouchMove={e => {
        if (held.current) setDelta(e.nativeEvent.pageX - begin.current);
      }}
      onTouchEnd={e => {
        end(e.nativeEvent.pageX);
        setDelta(0);
      }}
      onTouchCancel={() => {
        cancel();
        setDelta(0);
      }}
      style={[
        s.clip,
        { left, width },
        selected && s.selected,
        dragging && s.dragging,
        dragging && { transform: [{ translateX: delta }] },
      ]}
    >
      <View pointerEvents="none" style={s.thumbnails}>
        {clip.thumbnails.length ? (
          Array.from({ length: cells }, (_, i) => (
            <Image
              key={i}
              source={{
                uri:
                  clip.thumbnails[
                    Math.round(
                      ((clip.edit.start +
                        (i / Math.max(1, cells - 1)) *
                          (clip.edit.end - clip.edit.start)) /
                        Math.max(0.25, clip.duration)) *
                        (clip.thumbnails.length - 1),
                    )
                  ] || clip.thumbnails[0],
              }}
              style={s.image}
              resizeMode="cover"
            />
          ))
        ) : (
          <Text style={s.dim}>Vidéo {index + 1}</Text>
        )}
      </View>
      <Text pointerEvents="none" style={s.clipLabel}>
        {index + 1} · {clip.edit.speed}×
      </Text>
    </Pressable>
  );
}

// Exported so project persistence can retain metadata independently of display state.
export type TimelineEdit = ClipEdit;
const s = StyleSheet.create({
  hidden: { display: 'none' },
  root: {
    backgroundColor: '#17191d',
    paddingTop: 4,
    borderTopWidth: 1,
    borderColor: '#303238',
  },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 40,
  },
  clock: { color: '#f4eee4', fontSize: 12, fontVariant: ['tabular-nums'] },
  dim: { color: '#a9a8ad', fontSize: 11 },
  white: { color: '#f4eee4', fontSize: 21 },
  yellow: { color: '#ffc64b', fontSize: 19 },
  disabled: { color: '#505158', fontSize: 11 },
  row: { flexDirection: 'row', alignItems: 'center' },
  small: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: 32, alignItems: 'center' },
  ruler: { height: 36 },
  tick: {
    position: 'absolute',
    top: 8,
    color: '#a9a8ad',
    fontSize: 9,
    borderLeftWidth: 1,
    borderColor: '#56575d',
    paddingLeft: 4,
  },
  clip: {
    position: 'absolute',
    top: 38,
    height: 60,
    borderRadius: 7,
    backgroundColor: '#34363d',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#55565e',
  },
  selected: { borderColor: '#ffc64b' },
  dragging: { opacity: 0.8, borderColor: '#fff', zIndex: 10, elevation: 8 },
  thumbnails: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  image: { flex: 1, height: '100%' },
  clipLabel: {
    position: 'absolute',
    bottom: 2,
    left: 4,
    color: '#fff',
    fontSize: 10,
    backgroundColor: '#08090bcc',
    padding: 2,
  },
  junction: {
    position: 'absolute',
    top: 56,
    width: 24,
    height: 24,
    backgroundColor: '#101216f2',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderColor: '#ffc64b',
    borderWidth: 1,
  },
  junctionGlyph: { color: '#ffc64b', fontSize: 15, lineHeight: 18 },
  playhead: {
    position: 'absolute',
    top: 24,
    bottom: 3,
    width: 2,
    backgroundColor: '#fff',
  },
  head: {
    position: 'absolute',
    top: -3,
    left: -3,
    width: 8,
    height: 7,
    backgroundColor: '#fff',
    borderRadius: 2,
  },
  add: {
    width: 44,
    height: 60,
    marginLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#45464e',
    borderRadius: 8,
  },
  trim: { paddingHorizontal: 32, paddingVertical: 6 },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 32,
    paddingRight: 20,
    height: 36,
  },
  delete: {
    minWidth: 72,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
