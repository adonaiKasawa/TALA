import { z } from 'zod';
export const notificationKinds = [
  'comments',
  'mentions',
  'likes',
  'follows',
  'payments',
] as const;
export const notificationKind = z.enum(notificationKinds);
export const notificationSettings = z
  .object({
    items: z
      .array(
        z
          .object({
            kind: notificationKind,
            inApp: z.boolean(),
            push: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(4),
  })
  .strict();
export const registerDevice = z.discriminatedUnion('transport', [
  z
    .object({
      transport: z.literal('fcm'),
      platform: z.enum(['android', 'ios']),
      token: z
        .string()
        .min(20)
        .max(4096)
        .regex(/^[A-Za-z0-9_:.-]+$/),
    })
    .strict(),
  z
    .object({
      transport: z.literal('web'),
      platform: z.literal('web'),
      subscription: z
        .object({
          endpoint: z
            .url()
            .max(2048)
            .refine((endpoint) => {
              const url = new URL(endpoint);
              return (
                url.protocol === 'https:' &&
                !url.username &&
                !url.password &&
                (!url.port || url.port === '443') &&
                (url.hostname === 'fcm.googleapis.com' ||
                  url.hostname === 'web.push.apple.com' ||
                  url.hostname.endsWith('.push.apple.com') ||
                  url.hostname.endsWith('.push.services.mozilla.com') ||
                  url.hostname === 'updates.push.services.mozilla.com' ||
                  url.hostname.endsWith('.notify.windows.com'))
              );
            }, 'Service push non autorisé.'),
          keys: z
            .object({
              p256dh: z.string().regex(/^[A-Za-z0-9_-]{80,100}$/),
              auth: z.string().regex(/^[A-Za-z0-9_-]{20,30}$/),
            })
            .strict(),
          expirationTime: z.number().nullable().optional(),
        })
        .strict(),
    })
    .strict(),
]);
