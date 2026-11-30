import React, { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { trimEdge, precisionLabel } from './precision';
import { TrimTimeField } from './TrimTimeField';
export function TrimControl({ duration, start, end, cursor, onChange, zoom: controlledZoom, thumbnails = [], compact = false }: {
  duration: number; start: number; end: number; cursor?: number; speed?: number;
  onChange: (start: number, end: number) => void; zoom?: number; thumbnails?: string[]; compact?: boolean;
}) {
  const track = useRef<React.ComponentRef<typeof View>>(null), origin = useRef(0), grab = useRef(0);
  const [width, setWidth] = useState(1), [localZoom, setZoom] = useState(1), [dragging, setDragging] = useState(false);
  const zoom = controlledZoom ?? localZoom;
  const live = useRef({ start, end, duration, onChange, width: width * zoom });
  live.current = { start, end, duration, onChange, width: width * zoom };
  function update(edge: 'start' | 'end', x: number) { const v = live.current; v.onChange(...trimEdge(v.start, v.end, v.duration, edge, (x - origin.current) / v.width * v.duration)); }
  function grip(edge: 'start' | 'end') { return {
    onStartShouldSetResponder: () => true, onResponderTerminationRequest: () => false,
    onResponderGrant: (event: { nativeEvent: { pageX: number } }) => { const x = event.nativeEvent.pageX; setDragging(true); track.current?.measureInWindow(left => { origin.current = left; const v = live.current; grab.current = x - left - (edge === 'start' ? v.start : v.end) / v.duration * v.width; }); },
    onResponderMove: (event: { nativeEvent: { pageX: number } }) => update(edge, event.nativeEvent.pageX - grab.current),
    onResponderRelease: () => setDragging(false), onResponderTerminate: () => setDragging(false),
  }; }
  const cells = Math.min(24, Math.max(1, Math.ceil(width * zoom / 64)));
  return <View style={s.container}>
    {controlledZoom === undefined && <View style={s.labels}><Pressable accessibilityRole="button" accessibilityLabel="Réduire la précision de découpe" onPress={() => setZoom(v => Math.max(1, v / 2))} style={{ minWidth: 44, minHeight: 44 }}><Text style={s.label}>−</Text></Pressable><Text style={s.label}>Zoom {zoom}×</Text><Pressable accessibilityRole="button" accessibilityLabel="Agrandir la précision de découpe" onPress={() => setZoom(v => Math.min(64, v * 2))} style={{ minWidth: 44, minHeight: 44 }}><Text style={s.label}>＋</Text></Pressable></View>}
    <View style={compact && s.hidden} onLayout={event => { if (event.nativeEvent.layout.width > 0) setWidth(event.nativeEvent.layout.width); }}>
      <ScrollView horizontal scrollEnabled={!dragging} showsHorizontalScrollIndicator>
        <View ref={track} style={[s.track, { width: width * zoom }]} accessible accessibilityRole="adjustable" accessibilityLabel="Découper la vidéo" accessibilityValue={{ text: `De ${precisionLabel(start)} à ${precisionLabel(end)}` }}>
          <View pointerEvents="none" style={{ flexDirection: 'row', position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>{Array.from({ length: cells }, (_, i) => <View key={i} style={{ flex: 1 }}>{thumbnails.length > 0 && <Image source={{ uri: thumbnails[Math.min(thumbnails.length - 1, Math.floor(i / cells * thumbnails.length))] }} style={StyleSheet.absoluteFill} resizeMode="cover" />}</View>)}</View>
          <View pointerEvents="none" style={[s.selection, { left: start / (duration || 1) * width * zoom, width: (end - start) / (duration || 1) * width * zoom }]} />
          {(['start', 'end'] as const).map(edge => <View key={edge} {...grip(edge)} accessibilityLabel={edge === 'start' ? 'Poignée du début' : 'Poignée de fin'} style={{ position: 'absolute', left: (edge === 'start' ? start : end) / (duration || 1) * width * zoom - (edge === 'end' ? 30 : 0), top: 0, bottom: 0, width: 30, backgroundColor: '#ffc64b', borderRadius: 6, alignItems: 'center', justifyContent: 'center' }}><View style={s.grip} /></View>)}
          {cursor !== undefined && <View pointerEvents="none" style={[s.cursor, { left: Math.max(0, Math.min(1, cursor / (duration || 1))) * width * zoom }]} />}
        </View>
      </ScrollView>
    </View>
    <TrimTimeField label="Début" value={start} change={value => onChange(...trimEdge(start, end, duration, 'start', value))} />
    <TrimTimeField label="Fin" value={end} change={value => onChange(...trimEdge(start, end, duration, 'end', value))} />
    <Text style={[s.hint, compact && s.hidden]}>Glissez le ruban agrandi, puis ses poignées. Temps source au millième ; rendu limité aux images du fichier.</Text>
  </View>;
}
const s = StyleSheet.create({
  hidden: { display: 'none' },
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
