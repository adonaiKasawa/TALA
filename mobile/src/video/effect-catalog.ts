// Original TALA graphic overlays, rasterized for identical preview/export.
export const effectCatalog = [
  {
    "id": "glow-amber",
    "label": "Halo Ambre",
    "category": "Lumières"
  },
  {
    "id": "glow-rose",
    "label": "Halo Rose",
    "category": "Lumières"
  },
  {
    "id": "glow-violet",
    "label": "Halo Violet",
    "category": "Lumières"
  },
  {
    "id": "glow-cyan",
    "label": "Halo Cyan",
    "category": "Lumières"
  },
  {
    "id": "glow-emerald",
    "label": "Halo Émeraude",
    "category": "Lumières"
  },
  {
    "id": "glow-peach",
    "label": "Halo Pêche",
    "category": "Lumières"
  },
  {
    "id": "sunset",
    "label": "Coucher de soleil",
    "category": "Ambiances"
  },
  {
    "id": "aurora",
    "label": "Aurore",
    "category": "Ambiances"
  },
  {
    "id": "candy",
    "label": "Candy",
    "category": "Ambiances"
  },
  {
    "id": "firelight",
    "label": "Braise",
    "category": "Ambiances"
  },
  {
    "id": "ocean",
    "label": "Océan",
    "category": "Ambiances"
  },
  {
    "id": "dream",
    "label": "Rêve",
    "category": "Ambiances"
  },
  {
    "id": "cinema-bars",
    "label": "Cinémascope",
    "category": "Cadres"
  },
  {
    "id": "white-frame",
    "label": "Bord blanc",
    "category": "Cadres"
  },
  {
    "id": "gold-frame",
    "label": "Bord TALA",
    "category": "Cadres"
  },
  {
    "id": "viewfinder",
    "label": "Viseur",
    "category": "Cadres"
  },
  {
    "id": "scanlines",
    "label": "Lignes analogiques",
    "category": "Textures"
  },
  {
    "id": "dust",
    "label": "Poussière argentique",
    "category": "Textures"
  }
] as const;
export const effectSources: Record<string, number> = {
 'glow-amber': require('./effects/glow-amber.png'),
 'glow-rose': require('./effects/glow-rose.png'),
 'glow-violet': require('./effects/glow-violet.png'),
 'glow-cyan': require('./effects/glow-cyan.png'),
 'glow-emerald': require('./effects/glow-emerald.png'),
 'glow-peach': require('./effects/glow-peach.png'),
 'sunset': require('./effects/sunset.png'),
 'aurora': require('./effects/aurora.png'),
 'candy': require('./effects/candy.png'),
 'firelight': require('./effects/firelight.png'),
 'ocean': require('./effects/ocean.png'),
 'dream': require('./effects/dream.png'),
 'cinema-bars': require('./effects/cinema-bars.png'),
 'white-frame': require('./effects/white-frame.png'),
 'gold-frame': require('./effects/gold-frame.png'),
 'viewfinder': require('./effects/viewfinder.png'),
 'scanlines': require('./effects/scanlines.png'),
 'dust': require('./effects/dust.png'),
};
