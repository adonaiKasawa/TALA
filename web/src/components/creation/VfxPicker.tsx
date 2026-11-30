"use client";
import { useEffect, useState } from 'react';
import { vfxCatalog, type VfxEdit } from './vfx-catalog';
import { useVfxClock } from './vfx-clock';
export function VfxOverlay({ value, time: sourceTime, width, height, playing = false }: { value?: VfxEdit; time: number; width: number; height: number; playing?: boolean }) {
  const time = useVfxClock(sourceTime, playing && !!value);
  const item = vfxCatalog.find(pack => pack.id === value?.id);
  if (!item || !value || time < value.start || time >= value.start + value.duration) return null;
  const frame = value.id === 'explosion' ? Math.min(item.frames - 1, Math.floor((time - value.start) / value.duration * item.frames)) : Math.floor((time - value.start) * item.fps) % item.frames;
  const w = width * value.scale, h = w * item.frameHeight / item.frameWidth;
  return <div data-vfx={value.id} style={{ position: 'absolute', pointerEvents: 'none', left: value.x * width - w / 2, top: value.y * height - h / 2, width: w, height: h, opacity: value.opacity, backgroundImage: `url(/studio/vfx/${value.id}.png)`, backgroundSize: `${w * item.columns}px ${h * item.rows}px`, backgroundPosition: `${-(frame % item.columns) * w}px ${-Math.floor(frame / item.columns) * h}px` }} />;
}
export function VfxPicker({ value, total, change, replay }: { value?: VfxEdit; total: number; change: (value?: VfxEdit) => void; replay?: () => void }) {
  const [clock, setClock] = useState(0);
  useEffect(() => { const began = Date.now(); const timer = setInterval(() => setClock((Date.now() - began) / 1000), 1000 / 24); return () => clearInterval(timer); }, []);
  return <section className="studio-vfx"><strong>Effets animés</strong><div className="studio-vfx-grid">{vfxCatalog.map(item => <button key={item.id} aria-label={'VFX ' + item.label} aria-pressed={item.id === value?.id} onClick={() => change({ id: item.id, start: 0, duration: Math.min(total, item.id === 'explosion' ? item.frames / item.fps : 4), x: .5, y: item.id === 'flame' ? .75 : item.id === 'smoke' ? .6 : .5, scale: .85, opacity: item.id === 'smoke' ? .7 : 1 })}><span className="studio-vfx-preview"><VfxOverlay value={{ id: item.id, start: 0, duration: item.id === 'explosion' ? item.frames / item.fps : 999999, x: .5, y: .5, scale: 1, opacity: 1 }} time={item.id === 'explosion' ? clock % (item.frames / item.fps + .4) : clock} width={90} height={100} /></span><span>{item.label}</span></button>)}</div>
    {value && <>{replay && <button onClick={replay}>Rejouer l’effet</button>}{([['start', 'Début du VFX', 0, Math.max(0, total - value.duration)], ['duration', 'Durée du VFX', .1, Math.min(10, total - value.start)], ['scale', 'Taille du VFX', .15, 1], ['x', 'Position horizontale du VFX', 0, 1], ['y', 'Position verticale du VFX', 0, 1], ['opacity', 'Opacité du VFX', 0, 1]] as const).map(([key, label, min, max]) => <label key={key}>{label} · {value[key].toFixed(2)}<input type="range" min={min} max={max} step={.01} value={value[key]} onChange={event => change({ ...value, [key]: Number(event.target.value) })} /></label>)}<button onClick={() => change(undefined)}>Retirer le VFX</button></>}
    <small>Réglez le début, la durée et le placement de l’effet sur votre vidéo.</small>
  </section>;
}
