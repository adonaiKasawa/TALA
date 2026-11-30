"use client";
import { useRef, useState } from 'react';
import { ClipThumbnail } from './TransitionPicker';
import { precisionLabel, trimEdge } from './precision';
function TimeField({ label, value, change }: { label: string; value: number; change: (value: number) => void }) {
  const [text, setText] = useState(value.toFixed(3)), [editing, setEditing] = useState(false);
  function commit() { const next = Number(text.replace(',', '.')); if (text.trim() && Number.isFinite(next)) change(next); setEditing(false); setText(value.toFixed(3)); }
  return <div className="precision-time"><label>{label}<input aria-label={label + ' en secondes source'} inputMode="decimal" value={editing ? text : value.toFixed(3)} onChange={event => setText(event.target.value)} onFocus={() => { setText(value.toFixed(3)); setEditing(true); }} onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
    <button aria-label={label + ' moins une milliseconde'} onClick={() => change(value - .001)}>−</button>
    <button aria-label={label + ' plus une milliseconde'} onClick={() => change(value + .001)}>＋</button>
  </div>;
}
export function PrecisionTrim({ file, duration, start, end, change, preview }: { file: File; duration: number; start: number; end: number; change: (start: number, end: number) => void; preview: (seconds: number) => void }) {
  const [zoom, setZoom] = useState(1);
  const track = useRef<HTMLDivElement>(null), scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<{ edge: 'start' | 'end'; offset: number } | null>(null);
  function resize(value: number) {
    setZoom(Math.max(1, Math.min(64, value)));
    requestAnimationFrame(() => { if (scroll.current) scroll.current.scrollLeft = Math.max(0, start / duration * scroll.current.scrollWidth - scroll.current.clientWidth / 2); });
  }
  return <section className="precision-trim">
    <div className="precision-heading"><strong>Découpe précise</strong><button aria-label="Réduire la timeline" onClick={() => resize(zoom / 2)}>−</button><output>{zoom}×</output><button aria-label="Agrandir la timeline" onClick={() => resize(zoom * 2)}>＋</button></div>
    <div className="precision-scroll" ref={scroll}>
      <div ref={track} className="precision-track" style={{ width: (zoom * 100) + '%' }} onClick={event => { const box = event.currentTarget.getBoundingClientRect(); preview(Math.max(0, Math.min(duration, (event.clientX - box.left) / box.width * duration))); }}>
        <div className="precision-thumbs">{Array.from({ length: 8 }, (_, index) => <span key={index}><ClipThumbnail clip={{ file, start: duration * index / 8 }} /><small>{precisionLabel(duration * index / 8)}</small></span>)}</div>
        <div className="precision-selection" style={{ left: start / duration * 100 + '%', width: (end - start) / duration * 100 + '%' }} />
        {(['start', 'end'] as const).map(edge => <button key={edge} className="precision-grip" aria-label={edge === 'start' ? 'Poignée du début' : 'Poignée de fin'} style={{ left: (edge === 'start' ? start : end) / duration * 100 + '%', transform: edge === 'end' ? 'translateX(-100%)' : undefined }}
          onClick={event => event.stopPropagation()}
          onPointerDown={event => { event.preventDefault(); const box = track.current!.getBoundingClientRect(); drag.current = { edge, offset: event.clientX - box.left - (edge === 'start' ? start : end) / duration * box.width }; event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerMove={event => { if (!drag.current) return; const box = track.current!.getBoundingClientRect(); change(...trimEdge(start, end, duration, drag.current.edge, (event.clientX - box.left - drag.current.offset) / box.width * duration)); }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>Ⅱ</button>)}
      </div>
    </div>
    <TimeField label="Début" value={start} change={seconds => change(...trimEdge(start, end, duration, 'start', seconds))} />
    <TimeField label="Fin" value={end} change={seconds => change(...trimEdge(start, end, duration, 'end', seconds))} />
    <small>Zoomez puis faites défiler le ruban. Temps source au millième ; le rendu reste limité aux images du fichier.</small>
  </section>;
}
