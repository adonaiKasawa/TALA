// Unity Labs Paris flipbooks, CC0. Playback at 24 fps chosen by TALA.
export const vfxCatalog = [
  {
    "id": "smoke",
    "label": "Fumée",
    "columns": 20,
    "rows": 4,
    "frameWidth": 64,
    "frameHeight": 160,
    "frames": 80,
    "fps": 24
  },
  {
    "id": "explosion",
    "label": "Explosion",
    "columns": 5,
    "rows": 5,
    "frameWidth": 192,
    "frameHeight": 192,
    "frames": 25,
    "fps": 24
  },
  {
    "id": "flame",
    "label": "Flammes",
    "columns": 16,
    "rows": 4,
    "frameWidth": 96,
    "frameHeight": 192,
    "frames": 64,
    "fps": 24
  }
] as const;
export type VfxId = typeof vfxCatalog[number]['id'];
export type VfxEdit = { id: VfxId; start: number; duration: number; x: number; y: number; scale: number; opacity: number };
export const vfxSources: Record<string, number> = {
  'smoke': require('./vfx/smoke.png'),
  'explosion': require('./vfx/explosion.png'),
  'flame': require('./vfx/flame.png'),
};
