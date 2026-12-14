import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  mkdtemp,
  readFile,
  rmdir,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Request } from 'express';
import {
  MediaProcess,
  RejectedMedia,
} from '../videos/media-process.service.js';
import { VideoConfig } from '../videos/video-config.service.js';

export const maxStoryBytes = 6 * 1024 * 1024;
export const storyTypes = ['image/jpeg', 'image/png', 'video/mp4'] as const;

@Injectable()
export class StoryMedia {
  private processing = 0;
  constructor(
    private readonly media: MediaProcess,
    private readonly config: VideoConfig,
  ) {}

  async fromRequest(req: Request) {
    const type = storyTypes.find((value) => value === req.get('content-type'));
    if (!type || req.get('content-encoding'))
      throw new BadRequestException(
        'Choisissez une image JPEG/PNG ou une vidéo MP4.',
      );
    if (Number(req.get('content-length')) > maxStoryBytes)
      throw new PayloadTooLargeException('Une story peut peser jusqu’à 6 Mio.');
    if (this.processing >= 2)
      throw new ServiceUnavailableException(
        'Le traitement des stories est occupé. Réessayez.',
      );
    this.processing++;
    const receiveDeadline = setTimeout(() => req.destroy(), 30_000);
    let directory: string | undefined;
    try {
      const parts: Buffer[] = [];
      let size = 0;
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        const buffer = Buffer.from(chunk as Uint8Array);
        size += buffer.length;
        if (size > maxStoryBytes) {
          req.resume();
          throw new PayloadTooLargeException(
            'Une story peut peser jusqu’à 6 Mio.',
          );
        }
        parts.push(buffer);
      }
      clearTimeout(receiveDeadline);
      const bytes = Buffer.concat(parts, size);
      const image = type !== 'video/mp4';
      const png = type === 'image/png';
      const valid = image
        ? png
          ? bytes
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.subarray(4, 8).toString('ascii') === 'ftyp';
      if (!valid)
        throw new BadRequestException(
          'Le contenu ne correspond pas au type de fichier.',
        );

      directory = await mkdtemp(join(tmpdir(), 'tala-story-'));
      const input = join(
        directory,
        image ? (png ? 'input.png' : 'input.jpg') : 'input.mp4',
      );
      const output = join(directory, image ? 'story.jpg' : 'story.mp4');
      await writeFile(input, bytes, { mode: 0o600, flag: 'wx' });
      const signal = AbortSignal.timeout(25_000);
      const safeInput = [
        '-protocol_whitelist',
        'file',
        '-max_pixels',
        '16777216',
      ];
      if (image) {
        await this.media.ffmpeg(
          [
            ...safeInput,
            '-f',
            png ? 'png_pipe' : 'jpeg_pipe',
            '-i',
            input,
            '-map',
            '0:v:0',
            '-frames:v',
            '1',
            '-map_metadata',
            '-1',
            '-vf',
            "scale='min(1080,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease",
            '-c:v',
            'mjpeg',
            '-q:v',
            '4',
            '-update',
            '1',
            output,
          ],
          signal,
        );
      } else {
        const { stdout } = await this.media.run(
          this.config.value.FFPROBE_PATH,
          [
            '-v',
            'error',
            '-protocol_whitelist',
            'file',
            '-f',
            'mov',
            '-show_entries',
            'format=duration:stream=codec_type,codec_name,width,height,pix_fmt',
            '-of',
            'json',
            input,
          ],
          signal,
          10_000,
        );
        const probe = JSON.parse(stdout) as {
          format?: { duration?: string };
          streams?: Array<{
            codec_type: string;
            codec_name: string;
            width?: number;
            height?: number;
            pix_fmt?: string;
          }>;
        };
        const duration = Number(probe.format?.duration);
        const video = probe.streams?.find(
          (stream) => stream.codec_type === 'video',
        );
        const audio = probe.streams?.find(
          (stream) => stream.codec_type === 'audio',
        );
        if (
          !Number.isFinite(duration) ||
          duration <= 0 ||
          duration > 30 ||
          video?.codec_name !== 'h264' ||
          video.pix_fmt !== 'yuv420p' ||
          !video.width ||
          !video.height ||
          Math.max(video.width, video.height) > 1920 ||
          (audio && audio.codec_name !== 'aac')
        )
          throw new BadRequestException(
            'Utilisez un MP4 H.264/AAC de 30 secondes maximum, en 1080p ou moins.',
          );
        await this.media.ffmpeg(
          [
            '-protocol_whitelist',
            'file',
            '-f',
            'mov',
            '-i',
            input,
            '-map',
            '0:v:0',
            '-map',
            '0:a:0?',
            '-map_metadata',
            '-1',
            '-map_chapters',
            '-1',
            '-c',
            'copy',
            '-movflags',
            '+faststart',
            output,
          ],
          signal,
        );
      }
      const limit = image ? 2 * 1024 * 1024 : maxStoryBytes;
      const normalized = await stat(output);
      if (normalized.size <= 0 || normalized.size > limit)
        throw new BadRequestException(
          'Le média traité dépasse la taille autorisée.',
        );
      return {
        mime: image ? 'image/jpeg' : 'video/mp4',
        media: await readFile(output),
      };
    } catch (error) {
      if (error instanceof RejectedMedia || error instanceof SyntaxError)
        throw new BadRequestException('Impossible de lire ce fichier média.');
      throw error;
    } finally {
      clearTimeout(receiveDeadline);
      this.processing--;
      if (directory) {
        await Promise.all(
          ['input.jpg', 'input.png', 'input.mp4', 'story.jpg', 'story.mp4'].map(
            (file) => unlink(join(directory!, file)).catch(() => {}),
          ),
        );
        await rmdir(directory).catch(() => {});
      }
    }
  }
}
