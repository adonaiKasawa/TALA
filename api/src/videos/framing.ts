import type { z } from 'zod';
import type { framing } from './video.schema.js';

export function cropFrame(
  width: number,
  height: number,
  frame: z.infer<typeof framing>,
) {
  const [x, y] = frame.ratio.split(':').map(Number);
  const scale = Math.min(width / x, height / y) / frame.zoom;
  const w = Math.floor((x * scale) / 2) * 2;
  const h = Math.floor((y * scale) / 2) * 2;
  const left = Math.floor(((width - w) * frame.x) / 2) * 2;
  const top = Math.floor(((height - h) * frame.y) / 2) * 2;
  return { width: w, height: h, filter: `crop=${w}:${h}:${left}:${top}` };
}
