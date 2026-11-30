"use client";
import { useRef, useState } from 'react';
import { stickerCatalog } from './sticker-catalog';
export function StudioRail({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return <section className="studio-rail"><div className="studio-rail-heading"><strong>{label}</strong><span>Faire défiler →</span></div><div className="studio-rail-row">
    <button aria-label={'Options précédentes : ' + label} onClick={() => ref.current?.scrollBy({ left: -240, behavior: 'smooth' })}>‹</button>
    <div className="studio-rail-scroll" ref={ref}>{children}</div>
    <button aria-label={'Options suivantes : ' + label} onClick={() => ref.current?.scrollBy({ left: 240, behavior: 'smooth' })}>›</button>
  </div></section>;
}
export function StickerPicker({ add }: { add: (id: string) => void }) {
  const [category, setCategory] = useState('Tous'), [query, setQuery] = useState('');
  const items = stickerCatalog.filter(item => (category === 'Tous' || category === item.category) && (item.label + ' ' + item.category).toLowerCase().includes(query.toLowerCase()));
  return <div className="studio-catalog"><label>Rechercher un sticker<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher…" /></label>
    <StudioRail label={`${stickerCatalog.length} stickers`}>{['Tous', ...new Set(stickerCatalog.map(item => item.category))].map(value => <button key={value} aria-pressed={value === category} onClick={() => setCategory(value)}>{value}</button>)}</StudioRail>
    <div className="studio-sticker-grid">{items.map(item => <button key={item.id} aria-label={'Ajouter le sticker ' + item.label} title={item.label} onClick={() => add(item.id)} style={{ backgroundImage: `url(/studio/stickers/${item.id}.png)` }} />)}</div>
    {!items.length && <p>Aucun sticker trouvé.</p>}
    <small>Fluent Emoji · Microsoft · <a href="/studio/stickers/LICENSE.txt" target="_blank" rel="noreferrer">Licence MIT</a></small>
  </div>;
}
