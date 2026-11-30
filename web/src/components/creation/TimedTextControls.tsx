"use client";
import { useState } from "react";
import { textAnimations, textStyles, type TextAnimation, type TextStyleId } from './text-motion';
import { StudioRail } from './StudioCatalog';

export type TimedText = { text: string; start: number; end: number; animation?: TextAnimation; style?: TextStyleId };

export function TimedTextControls({ layers, change, seconds }: { layers: TimedText[]; change: (value: TimedText[]) => void; seconds: number }) {
  const [text, setText] = useState("");
  const [animation, setAnimation] = useState<TextAnimation>('none'), [style, setStyle] = useState<TextStyleId>('classic');
  const [start, setStart] = useState(Math.max(0, seconds).toFixed(1));
  const [end, setEnd] = useState((Math.max(0, seconds) + 1).toFixed(1));
  const from = Number(start), to = Number(end);
  const valid = text.trim() && start !== "" && from >= 0 && to - from >= 0.1 && to <= 14400;
  return <div className="creation-frame-tools">
    <strong>Texte minuté</strong>
    {layers.map((layer, index) => <div key={index} className="creation-tool-row">
      <span>{layer.start}–{layer.end} s · {layer.text}</span>
      <button onClick={() => change(layers.filter((_, i) => i !== index))}>Retirer le texte {index + 1}</button>
      <label>Animation du texte {index + 1}<select value={layer.animation || 'none'} onChange={event => change(layers.map((item, i) => i === index ? { ...item, animation: event.target.value as TextAnimation } : item))}>{textAnimations.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <label>Style du texte {index + 1}<select value={layer.style || 'classic'} onChange={event => change(layers.map((item, i) => i === index ? { ...item, style: event.target.value as TextStyleId } : item))}>{textStyles.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    </div>)}
    {layers.length < 8 && <>
      <label>Texte à afficher<input value={text} onChange={(event) => setText(event.target.value)} maxLength={200} /></label>
      <StudioRail label="Animations du texte">{textAnimations.map(item => <button key={item.id} aria-pressed={item.id === animation} onClick={() => setAnimation(item.id)}>{item.label}</button>)}</StudioRail>
      <StudioRail label="Styles du texte">{textStyles.map(item => <button key={item.id} aria-pressed={item.id === style} onClick={() => setStyle(item.id)} style={{ color: item.color, textShadow: `0 0 4px ${item.outline}` }}>{item.label}</button>)}</StudioRail>
      <label>Début du texte (s)<input type="number" min="0" step="0.1" value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <label>Fin du texte (s)<input type="number" min="0" step="0.1" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      <button disabled={!valid} onClick={() => {
        change([...layers, { text: text.trim(), start: from, end: to, animation, style }]);
        setText("");
      }}>Ajouter le texte minuté</button>
    </>}
  </div>;
}
