import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

/** Explicit paging controls and clipped next item expose overflow without a gesture lesson. */
export function OptionRail({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [viewport, setViewport] = useState(0), [content, setContent] = useState(0), [offset, setOffset] = useState(0);
  const more = content > viewport + offset + 4, back = offset > 4;
  return <View style={s.root}>
    <View style={s.heading}><Text style={s.label}>{label}</Text><Text style={s.hint}>{more ? 'Glisser pour voir la suite →' : back ? '← Autres options' : ''}</Text></View>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Options précédentes : ' + label} disabled={!back} style={s.arrow} onPress={() => ref.current?.scrollTo({ x: Math.max(0, offset - viewport * .75), animated: true })}><Text style={back ? s.active : s.disabled}>‹</Text></Pressable>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator onLayout={e => setViewport(e.nativeEvent.layout.width)} onContentSizeChange={width => setContent(width)} onScroll={e => setOffset(e.nativeEvent.contentOffset.x)} scrollEventThrottle={100} contentContainerStyle={s.content}>{children}</ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel={'Options suivantes : ' + label} disabled={!more} style={s.arrow} onPress={() => ref.current?.scrollTo({ x: Math.min(content - viewport, offset + viewport * .75), animated: true })}><Text style={more ? s.active : s.disabled}>›</Text></Pressable>
    </View>
  </View>;
}
const s = StyleSheet.create({ root: { flexShrink: 0, backgroundColor: '#08090b' }, heading: { paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }, label: { color: '#eee9df', fontSize: 11 }, hint: { color: '#c9a969', fontSize: 10 }, row: { flexDirection: 'row', alignItems: 'center' }, content: { gap: 6, paddingVertical: 8 }, arrow: { width: 28, minHeight: 48, justifyContent: 'center', alignItems: 'center' }, active: { color: '#ffc64b', fontSize: 28 }, disabled: { color: '#393a3d', fontSize: 28 } });
