"use client";
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Send } from '../types';
import { transitionCatalog, transitionLength, type Transition } from './transitions';
type Clip = { file: File; start: number; end?: number };
let extraction: Promise<unknown> = Promise.resolve();
const cache = new WeakMap<File, Map<number, Promise<string>>>();
function thumbnail(file: File, time: number) {
  const frames = cache.get(file) || new Map<number, Promise<string>>(); cache.set(file, frames);
  const old = frames.get(time); if (old) return old;
  const next = extraction.then(() => decodeThumbnail(file, time));
  extraction = next.catch(() => {});
  if (frames.size >= 8) frames.delete(frames.keys().next().value!);
  frames.set(time, next); return next;
}
async function decodeThumbnail(file: File, time: number) {
  const video = document.createElement('video'), url = URL.createObjectURL(file);
  video.muted = true; video.preload = 'auto';
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Chargement du clip trop long.')), 8000);
      const finish = () => {
        const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 284;
        const ctx = canvas.getContext('2d')!; const scale = Math.min(160 / video.videoWidth, 284 / video.videoHeight);
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 160, 284);
        ctx.drawImage(video, (160 - video.videoWidth * scale) / 2, (284 - video.videoHeight * scale) / 2, video.videoWidth * scale, video.videoHeight * scale);
        clearTimeout(timer); resolve(canvas.toDataURL('image/jpeg', .6).split(',')[1]);
      };
      video.onerror = () => { clearTimeout(timer); reject(Error('Clip illisible.')); };
      video.onloadeddata = () => { const target = Math.max(0, Math.min(time, video.duration - .1)); if (Math.abs(video.currentTime - target) < .01) finish(); else { video.onseeked = finish; video.currentTime = target; } };
      video.src = url;
    });
  } finally { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
}
export function ClipThumbnail({ clip }: { clip: Clip }) {
  const [image, setImage] = useState('');
  useEffect(() => { let alive = true; void thumbnail(clip.file, clip.start).then(value => { if (alive) setImage(value); }).catch(() => {}); return () => { alive = false; }; }, [clip.file, clip.start]);
  return <span className="clip-thumbnail" aria-hidden="true" style={{ backgroundImage: image ? `url(data:image/jpeg;base64,${image})` : undefined }} />;
}
export function TransitionDurationControl({ value, duration, maxDuration, change }: { value: Transition; duration?: number; maxDuration: number; change: (value: number) => void }) {
  const seconds = transitionLength(value, duration);
  const limit = Math.floor((maxDuration + .000001) * 20) / 20;
  const disabled = value === 'cut' || limit < .1;
  return <div className="transition-duration" data-testid="transition-duration-controls">
    <div className="transition-duration-heading"><strong>Durée de transition</strong><output>{seconds.toFixed(2).replace('.', ',')} s</output></div>
    <input type="range" min={disabled ? 0 : .1} max={disabled ? 3 : limit} step={.05} value={seconds} disabled={disabled}
      aria-label="Durée de transition" aria-valuetext={seconds.toFixed(2) + ' secondes'} onChange={event => change(Number(event.target.value))} />
    <div className="transition-duration-presets">{[.5, 1, 2, 3].map(seconds => <button key={seconds} type="button"
      aria-label={'Durée de transition ' + seconds + ' seconde' + (seconds > 1 ? 's' : '')}
      disabled={disabled || seconds > limit} aria-pressed={!disabled && Math.abs(transitionLength(value, duration) - seconds) < .001}
      onClick={() => change(seconds)}>{String(seconds).replace('.', ',')} s</button>)}</div>
    <p>{value === 'cut' ? 'Choisissez une transition ci-dessous pour régler sa durée.' : limit < .1 ? 'Rallongez les clips pour une transition de 0,1 s minimum.' : `Jusqu’à ${limit.toFixed(2).replace('.', ',')} s selon les clips.`}</p>
  </div>;
}
export function TransitionPicker({ before, after, value, duration, change, send }: { before: Clip; after: Clip; value: Transition; duration?: number; change: (value: Transition) => void; send: Send }) {
  const requestPreview = useEffectEvent((body: unknown) => send('/api/videos/transition-preview', 'POST', body));
  const [images, setImages] = useState<string[]>([]), [preview, setPreview] = useState<{ id: Transition; duration?: number; url: string }>(), [error, setError] = useState(''), [retry, setRetry] = useState(0);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let alive = true;
    void Promise.all([thumbnail(before.file, before.end ? before.end - .1 : before.start), thumbnail(after.file, after.start)]).then(result => { if (alive) setImages(result); }).catch(() => { if (alive) setError('Vignettes indisponibles.'); });
    return () => { alive = false; };
  }, [before.file, before.start, before.end, after.file, after.start]);
  useEffect(() => {
    if (images.length !== 2) return;
    let alive = true;
    let url: string | undefined;
    const timer = setTimeout(() => { queue.current = queue.current.then(async () => {
      if (!alive) return;
      try {
      const result = await requestPreview({ transition: value, transitionDuration: duration, before: images[0], after: images[1] });
      const data = result as { data: string };
      if (!data.data) throw Error('Aperçu indisponible.');
      if (alive) {
        url = URL.createObjectURL(new Blob([Uint8Array.from(atob(data.data), char => char.charCodeAt(0))], { type: 'video/mp4' }));
        setPreview({ id: value, duration, url }); setError('');
      }
      } catch { if (alive) setError('Aperçu indisponible. Réessayez.'); }
    }); }, 300);
    return () => { alive = false; clearTimeout(timer); if (url) URL.revokeObjectURL(url); };
  }, [images, value, duration, retry]);
  return <section className="transition-picker">
    <p>Prévisualisez chaque transition avec les images de vos clips.</p><div className="transition-grid">
    {transitionCatalog.map(item => <button key={item.id} aria-label={'Transition ' + item.label} aria-pressed={item.id === value} onClick={() => change(item.id)}>
      <span className="transition-media" style={{ backgroundImage: images[0] ? `url(data:image/jpeg;base64,${images[0]})` : undefined }}>
        <span className="transition-incoming" style={{ backgroundImage: images[1] ? `url(data:image/jpeg;base64,${images[1]})` : undefined }} />
        {item.id === value && preview?.id === item.id && preview.duration === duration ? <video src={preview.url} autoPlay loop muted playsInline aria-label={'Aperçu animé ' + item.label} /> : <span className="transition-play">{item.id === value ? '…' : '▶'}</span>}
      </span><span>{item.label}</span>
    </button>)}
  </div>{error && <p role="status">{error} <button onClick={() => setRetry(v => v + 1)}>Réessayer l’aperçu</button></p>}</section>;
}
