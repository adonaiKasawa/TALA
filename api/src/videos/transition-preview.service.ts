import { BadRequestException, HttpException, Injectable } from '@nestjs/common';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { z } from 'zod';
import { VideoConfig } from './video-config.service.js';
import { timelineGraph } from './timeline-graph.js';
import { transitionNames, transitionOverlap } from './transitions.js';
const execute = promisify(execFile);
const body = z.object({ transition: z.enum(transitionNames), transitionDuration: z.number().finite().min(.1).max(3).optional(), before: z.string().max(90000).regex(/^[A-Za-z0-9+/]+={0,2}$/), after: z.string().max(90000).regex(/^[A-Za-z0-9+/]+={0,2}$/) }).strict();
export function boundedJpeg(bytes: Buffer) {
  if (bytes.length > 65536 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset++] !== 0xff) return false;
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9) return false;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      const h = bytes.readUInt16BE(offset + 3), w = bytes.readUInt16BE(offset + 5);
      return w > 0 && h > 0 && w <= 512 && h <= 512;
    }
    offset += length;
  }
  return false;
}
@Injectable()
export class TransitionPreview {
  private active = new Set<string>();
  private cache = new Map<string, { at: number; data: string }>();
  constructor(private readonly config: VideoConfig) {}
  async render(owner: string, input: unknown) {
    const value = body.parse(input);
    const images = [value.before, value.after].map(encoded => {
      const bytes = Buffer.from(encoded, 'base64');
      if (!boundedJpeg(bytes)) throw new BadRequestException('Vignettes JPEG de 512 px maximum requises.');
      return bytes;
    });
    const key = createHash('sha256').update(JSON.stringify([owner, value.transition, value.transitionDuration])).update(images[0]).update(images[1]).digest('hex');
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < 300000) return { data: cached.data, type: 'video/mp4' };
    if (this.active.has(owner) || this.active.size >= 2) throw new HttpException('Un aperçu est déjà en préparation. Réessayez.', 429);
    this.active.add(owner);
    let directory: string | undefined;
    try {
      directory = await mkdtemp(join(tmpdir(), 'tala-transition-'));
      await Promise.all(images.map((image, i) => writeFile(join(directory!, i + '.jpg'), image)));
      const seconds = Math.max(1, 2 * (value.transitionDuration ?? 0));
      const clip = { duration: seconds, videoFilters: `trim=duration=${seconds},setpts=PTS-STARTPTS`, audioFilters: '', audio: [], muted: true };
      const overlap = transitionOverlap(value.transition, value.transitionDuration);
      const graph = timelineGraph({ width: 160, height: 284, overlap, transition: value.transition, transitionDuration: value.transitionDuration, overlay: false, timedTexts: [], clips: [clip, clip] }, false);
      const output = join(directory, 'preview.mp4');
      await execute(this.config.value.FFMPEG_PATH, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-max_alloc', '16777216', '-threads', '1', '-filter_complex_threads', '1', '-loop', '1', '-i', join(directory, '0.jpg'), '-loop', '1', '-i', join(directory, '1.jpg'), '-filter_complex', graph, '-map', '[edited]', '-an', '-t', String(seconds * 2 - overlap), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25', '-r', '15', '-movflags', '+faststart', '-fs', '524288', output], { timeout: 10000, windowsHide: true, maxBuffer: 65536 });
      const data = (await readFile(output)).toString('base64');
      if (this.cache.size >= 24) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { data, at: Date.now() });
      return { data, type: 'video/mp4' };
    } finally {
      this.active.delete(owner);
      if (directory && resolve(directory).startsWith(join(resolve(tmpdir()), 'tala-transition-'))) await rm(directory, { recursive: true, force: true });
    }
  }
}
