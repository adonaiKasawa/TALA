import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
export function TrimTimeField({ label, value, change }: { label: string; value: number; change: (seconds: number) => void }) {
  const [text, setText] = useState(value.toFixed(3)), [editing, setEditing] = useState(false);
  const focused = useRef(false);
  function commit() { if (!focused.current) return; focused.current = false; const next = Number(text.replace(',', '.')); if (text.trim() && Number.isFinite(next)) change(next); setEditing(false); }
  return <View style={s.row}><Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label + ' en secondes source'} value={editing ? text : value.toFixed(3)} onChangeText={setText} selectTextOnFocus keyboardType="decimal-pad" returnKeyType="done" onFocus={() => { focused.current = true; setText(value.toFixed(3)); setEditing(true); }} onBlur={commit} onSubmitEditing={commit} style={s.input} />
    <Pressable accessibilityRole="button" accessibilityLabel={label + ' moins une milliseconde'} onPress={() => change(value - .001)} style={s.button}><Text style={s.text}>−</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={label + ' plus une milliseconde'} onPress={() => change(value + .001)} style={s.button}><Text style={s.text}>＋</Text></Pressable>
  </View>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 6 }, label: { color: '#ddd8d0', flex: 1, fontSize: 12 }, input: { width: 86, minHeight: 44, paddingHorizontal: 8, color: '#ffc64b', backgroundColor: '#272a2f', borderRadius: 8, fontVariant: ['tabular-nums'] }, button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, text: { color: '#fff', fontSize: 18 } });
