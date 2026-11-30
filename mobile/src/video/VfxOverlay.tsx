import React from 'react';
import { Image, View } from 'react-native';
import { vfxCatalog, vfxSources, type VfxEdit } from './vfx-catalog';
import { useVfxClock } from './vfx-clock';
export function VfxOverlay({ value, time: sourceTime, width, height, playing = false }: { value?: VfxEdit; time: number; width: number; height: number; playing?: boolean }) {
  const time = useVfxClock(sourceTime, playing && !!value);
  if (!value || time < value.start || time >= value.start + value.duration) return null;
  const item = vfxCatalog.find(pack => pack.id === value.id);
  if (!item) return null;
  const frame = value.id === 'explosion' ? Math.min(item.frames - 1, Math.floor((time - value.start) / value.duration * item.frames)) : Math.floor((time - value.start) * item.fps) % item.frames;
  const w = width * value.scale, h = w * item.frameHeight / item.frameWidth;
  return <View pointerEvents="none" style={{ position: 'absolute', left: value.x * width - w / 2, top: value.y * height - h / 2, width: w, height: h, overflow: 'hidden', opacity: value.opacity }}>
    <Image source={vfxSources[value.id]} resizeMode="stretch" style={{ position: 'absolute', width: w * item.columns, height: h * item.rows, left: -(frame % item.columns) * w, top: -Math.floor(frame / item.columns) * h }} />
  </View>;
}
