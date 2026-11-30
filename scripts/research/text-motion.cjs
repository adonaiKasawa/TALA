const fs=require('fs');
const source=`export const textAnimations = [
  { id: 'none', label: 'Sans animation' }, { id: 'fade', label: 'Fondu doux' },
  { id: 'pop', label: 'Pop' }, { id: 'grow', label: 'Agrandissement' },
  { id: 'rise', label: 'Montée' }, { id: 'slide', label: 'Glissé gauche' },
] as const;
export type TextAnimation = typeof textAnimations[number]['id'];
export const textStyles = [
 { id: 'classic', label: 'Classique', color: '#ffffff', outline: '#101010', border: 2, shadow: 1, italic: false },
 { id: 'gold', label: 'Or TALA', color: '#ffc64b', outline: '#221607', border: 2, shadow: 2, italic: false },
 { id: 'neon', label: 'Néon rose', color: '#ffffff', outline: '#fa3290', border: 3, shadow: 3, italic: false },
 { id: 'electric', label: 'Électrique', color: '#73e7ff', outline: '#102854', border: 3, shadow: 2, italic: false },
 { id: 'ink', label: 'Encre', color: '#151515', outline: '#ffffff', border: 3, shadow: 0, italic: false },
 { id: 'mint', label: 'Menthe', color: '#a4ffe0', outline: '#0a302b', border: 2, shadow: 1, italic: false },
 { id: 'editorial', label: 'Éditorial', color: '#fff4d9', outline: '#181818', border: 1, shadow: 2, italic: true },
 { id: 'purple', label: 'Violet', color: '#ddb3ff', outline: '#281646', border: 3, shadow: 2, italic: false },
] as const;
export type TextStyleId = typeof textStyles[number]['id'];
export function textMotion(layer: { start: number; end: number; animation?: TextAnimation }, time: number) {
 const duration = Math.min(.3, (layer.end - layer.start) / 2);
 const p = Math.max(0, Math.min(1, (time - layer.start) / duration));
 const exit = Math.max(0, Math.min(1, (layer.end - time) / duration));
 return { opacity: layer.animation && layer.animation !== 'none' ? Math.min(p, exit) : 1,
   scale: layer.animation === 'pop' ? .65 + .35 * p : layer.animation === 'grow' ? .2 + .8 * p : 1,
   x: layer.animation === 'slide' ? -.12 * (1 - p) : 0,
   y: layer.animation === 'rise' ? .04 * (1 - p) : 0 };
}
`;
for(const dir of ['mobile/src/video','web/src/components/creation','api/src/videos'])fs.writeFileSync(dir+'/text-motion.ts',source);
