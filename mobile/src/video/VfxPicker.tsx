import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { vfxCatalog, type VfxEdit } from './vfx-catalog';
import { VfxOverlay } from './VfxOverlay';
import { StudioSlider } from './StudioSlider';
export function VfxPicker({ value, total, change, replay }: { value?: VfxEdit; total: number; change: (value?: VfxEdit) => void; replay?: () => void }) {
  const [clock, setClock] = useState(0);
  useEffect(() => { const began = Date.now(); const timer = setInterval(() => setClock((Date.now() - began) / 1000), 1000 / 24); return () => clearInterval(timer); }, []);
  return <View style={{ gap: 10 }}><Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Effets animés</Text><View style={{ flexDirection: 'row', gap: 8 }}>
    {vfxCatalog.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={'VFX ' + item.label} accessibilityState={{ selected: value?.id === item.id }} onPress={() => change({ id: item.id, start: 0, duration: Math.min(item.id === 'explosion' ? item.frames / item.fps : 4, total), x: .5, y: item.id === 'flame' ? .75 : item.id === 'smoke' ? .6 : .5, scale: .85, opacity: item.id === 'smoke' ? .7 : 1 })} style={{ flex: 1, borderRadius: 12, borderWidth: 2, borderColor: value?.id === item.id ? '#ffc64b' : '#41454d', backgroundColor: '#090a0c', overflow: 'hidden' }}>
      <View style={{ height: 100 }}><VfxOverlay value={{ id: item.id, start: 0, duration: item.id === 'explosion' ? item.frames / item.fps : 999999, x: .5, y: .5, scale: 1, opacity: 1 }} time={item.id === 'explosion' ? clock % (item.frames / item.fps + .4) : clock} width={90} height={100} /></View><Text style={{ color: '#fff', textAlign: 'center', padding: 6 }}>{item.label}</Text>
    </Pressable>)}
  </View>{value && <>
    {!!replay && <Pressable accessibilityRole="button" accessibilityLabel="Rejouer l’effet" onPress={replay} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: '#ffc64b' }}>▶ Rejouer l’effet</Text></Pressable>}
    <StudioSlider label="Début du VFX" min={0} max={Math.max(0, total - value.duration)} value={value.start} change={start => change({ ...value, start })} format={v => v.toFixed(1) + ' s'} />
    <StudioSlider label="Durée du VFX" min={.1} max={Math.min(10, total - value.start)} value={value.duration} change={duration => change({ ...value, duration })} format={v => v.toFixed(1) + ' s'} />
    <StudioSlider label="Taille du VFX" min={.15} max={1} value={value.scale} change={scale => change({ ...value, scale })} />
    <StudioSlider label="Position horizontale du VFX" min={0} max={1} value={value.x} change={x => change({ ...value, x })} />
    <StudioSlider label="Position verticale du VFX" min={0} max={1} value={value.y} change={y => change({ ...value, y })} />
    <StudioSlider label="Opacité du VFX" min={0} max={1} value={value.opacity} change={opacity => change({ ...value, opacity })} />
    <Pressable accessibilityRole="button" accessibilityLabel="Retirer le VFX" onPress={() => change(undefined)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: '#ffc64b' }}>Retirer le VFX</Text></Pressable>
  </>}<Text style={{ color: '#999', fontSize: 10 }}>Réglez le début, la durée et le placement de l’effet sur votre vidéo.</Text></View>;
}
