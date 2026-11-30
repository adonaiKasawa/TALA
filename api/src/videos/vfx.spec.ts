import { editRecipe } from './video.schema';
import { vfxGraph, vfxInput } from './vfx';
import { boundedJpeg } from './transition-preview.service';
const vfx = { id: 'explosion' as const, start: .5, duration: 1, x: .5, y: .5, scale: .55, opacity: 1 };
test('les anciens montages restent valides et le VFX est limité aux packs intégrés', () => {
  expect(editRecipe.safeParse({}).success).toBe(true);
  expect(editRecipe.safeParse({ vfx }).success).toBe(true);
  expect(editRecipe.safeParse({ vfx: { ...vfx, id: '../secrets' } }).success).toBe(false);
  expect(editRecipe.safeParse({ vfx: { ...vfx, duration: 100000 } }).success).toBe(false);
  expect(editRecipe.safeParse({ vfx: { ...vfx, opacity: 2 } }).success).toBe(false);
});
test('le graphe recadre réellement les images successives et limite l’effet dans le temps', () => {
  const graph = vfxGraph('base', 'final', 1, vfx, 360, 640);
  expect(graph).toContain('crop=192:192');
  expect(graph).toContain('t-0.5');
  expect(graph).toContain("gte(t,0.5)*lt(t,1.5)");
  expect(graph).toContain('shortest=1');
  expect(vfxInput(vfx).at(-1)).toMatch(/assets[\\/]vfx[\\/]explosion.png$/);
});

test('une explosion étendue joue une seule séquence plutôt que trois explosions répétées', () => {
  const graph = vfxGraph('base', 'final', 1, { ...vfx, duration: 3 }, 360, 640);
  expect(graph).toContain('min(24,floor(max(0,t-0.5)/3*25))');
  expect(graph).not.toContain('mod(floor(max(0,t-0.5)*24');
});
test('les faux JPEG et les images aux dimensions démesurées ne passent pas dans le renderer', () => {
  expect(boundedJpeg(Buffer.from('not an image'))).toBe(false);
  const jpeg = Buffer.from([255,216,255,192,0,11,8,0,120,0,120,1,1,17,0,255,217]);
  expect(boundedJpeg(jpeg)).toBe(true);
  jpeg.writeUInt16BE(10000, 9);
  expect(boundedJpeg(jpeg)).toBe(false);
});
