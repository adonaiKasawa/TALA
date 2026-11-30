import { resolve } from 'node:path';
import { vfxCatalog, type VfxEdit } from './vfx-catalog.js';
export function vfxInput(value?: VfxEdit) {
  if (!value) return [];
  const pack = vfxCatalog.find(item => item.id === value.id);
  if (!pack) throw Error('VFX inconnu');
  return ['-loop', '1', '-framerate', String(pack.fps), '-i', resolve(__dirname, '../../assets/vfx', pack.id + '.png')];
}
export function vfxGraph(input: string, output: string, index: number, value: VfxEdit, width: number, height: number) {
  const item = vfxCatalog.find(pack => pack.id === value.id)!;
  const w = Math.max(2, Math.round(width * value.scale)), h = Math.max(2, Math.round(w * item.frameHeight / item.frameWidth));
  const frame = value.id === 'explosion' ? `min(${item.frames - 1},floor(max(0,t-${value.start})/${value.duration}*${item.frames}))` : `mod(floor(max(0,t-${value.start})*${item.fps}+0.0001),${item.frames})`;
  return `[${index}:v]format=rgba,crop=${item.frameWidth}:${item.frameHeight}:'mod(${frame},${item.columns})*${item.frameWidth}':'floor(${frame}/${item.columns})*${item.frameHeight}',scale=${w}:${h},colorchannelmixer=aa=${value.opacity}[vfx];[${input}][vfx]overlay=x=${Math.round(width * value.x - w / 2)}:y=${Math.round(height * value.y - h / 2)}:enable='gte(t,${value.start})*lt(t,${value.start + value.duration})':shortest=1[${output}]`;
}
