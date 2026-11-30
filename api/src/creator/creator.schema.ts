import { z } from 'zod';
export const periodQuery = z
  .object({ days: z.enum(['7', '28', '90']).default('28') })
  .strict();
export const creatorCommentsQuery = z
  .object({
    filter: z.enum(['all', 'pinned', 'restricted']).default('all'),
    videoId: z.uuid().optional(),
    q: z.string().trim().max(80).default(''),
    cursor: z.string().max(800).optional(),
  })
  .strict();
export const creatorQuery = z
  .object({
    days: z.enum(['7', '28', '90']).default('28'),
    status: z
      .enum(['all', 'drafts', 'processing', 'ready', 'published', 'failed'])
      .default('all'),
    kind: z.enum(['all', 'short', 'long']).default('all'),
    q: z.string().trim().max(80).default(''),
    cursor: z.string().max(800).optional(),
  })
  .strict();
export const statusGroups = {
  drafts: ['draft', 'uploading'],
  processing: [
    'queued',
    'analyzing',
    'optimizing',
    'transferring',
    'mux_processing',
  ],
  ready: ['ready'],
  published: ['published'],
  failed: ['failed', 'rejected'],
} as const;
export function range(days: number, now = new Date()) {
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { start, now };
}
