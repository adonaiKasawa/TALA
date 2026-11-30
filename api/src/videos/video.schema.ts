import { z } from 'zod';
import { transitionNames } from './transitions.js';
import { textAnimations, textStyles } from './text-motion.js';
import { vfxCatalog } from './vfx-catalog.js';
export const videoId = z.uuid();
export const framing = z
  .object({
    ratio: z.enum(['9:16', '1:1', '16:9']),
    zoom: z.number().min(1).max(3),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  })
  .strict();
export const grading = z
  .object({
    contrast: z.number().min(0.75).max(1.5),
    saturation: z.number().min(0).max(2),
    intensity: z.number().min(0).max(1),
  })
  .strict();
const clipEdit = z
  .object({
    start: z.number().finite().min(0).max(14400).default(0),
    end: z.number().finite().positive().max(14400).optional(),
    speed: z
      .union([z.literal(0.5), z.literal(1), z.literal(1.5), z.literal(2)])
      .default(1),
    muted: z.boolean().default(false),
  })
  .strict()
  .refine(
    (value) => value.end === undefined || value.end - value.start >= 0.25,
    { message: 'Conservez au moins un quart de seconde.' },
  );
export const editRecipe = clipEdit
  .safeExtend({
    overlay: z.boolean().default(false),
    customCover: z.boolean().default(false),
    vfx: z.object({ id: z.enum(vfxCatalog.map(item => item.id)), start: z.number().finite().min(0).max(14400), duration: z.number().finite().min(.1).max(10), x: z.number().finite().min(0).max(1), y: z.number().finite().min(0).max(1), scale: z.number().finite().min(.15).max(1), opacity: z.number().finite().min(0).max(1) }).strict().optional(),
    framing: framing.optional(),
    clips: z
      .array(
        clipEdit.safeExtend({
          bytes: z.number().int().positive().max(1073741824),
        }),
      )
      .min(2)
      .max(10)
      .optional(),
    transition: z.enum(transitionNames).default('cut'),
    transitionDuration: z.number().finite().min(0.1).max(3).optional(),
    grading: grading.optional(),
    timedTexts: z
      .array(
        z
          .object({
            text: z.string().trim().min(1).max(200),
            animation: z.enum(textAnimations.map(item => item.id)).optional(),
            style: z.enum(textStyles.map(item => item.id)).optional(),
            start: z.number().min(0).max(14400),
            end: z.number().positive().max(14400),
          })
          .strict()
          .refine(({ start, end }) => end - start >= 0.1),
      )
      .max(8)
      .default([]),
  })
  .refine(
    (value) =>
      !value.clips ||
      (value.start === 0 &&
        value.end === undefined &&
        value.speed === 1 &&
        !value.muted),
    {
      message: 'Les coupes et vitesses appartiennent aux séquences du montage.',
    },
  );
const fields = z
  .object({
    title: z.string().trim().min(1).max(140),
    description: z.string().max(5000),
    visibility: z.enum(['public', 'unlisted', 'private']),
    kind: z.enum(['short', 'long']),
    thumbnailTime: z.number().finite().min(0).max(14400),
    language: z
      .string()
      .regex(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/)
      .max(35),
    category: z.string().trim().max(60),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .nullable()
      .optional(),
    allowDownload: z.boolean(),
    trial: z.boolean(),
  })
  .strict();
export const videoMetadata = fields.extend({
  description: fields.shape.description.default(''),
  visibility: fields.shape.visibility.default('private'),
  kind: fields.shape.kind.default('short'),
  thumbnailTime: fields.shape.thumbnailTime.default(0),
  language: fields.shape.language.default('und'),
  category: fields.shape.category.default(''),
  allowDownload: fields.shape.allowDownload.default(false),
  trial: fields.shape.trial.default(false),
});
export const createVideo = videoMetadata
  .extend({
    size: z.number().int().positive().max(1073741824),
    editRecipe: editRecipe
      .optional()
      .describe(
        'Montage fixé à la création : début/fin en secondes source, vitesse 0.5/1/1.5/2 et retrait du son. Appliqué par FFmpeg avant Mux. Non modifiable par PATCH.',
      ),
  })
  .refine(
    (value) =>
      !value.editRecipe?.clips ||
      value.editRecipe.clips.reduce((bytes, clip) => bytes + clip.bytes, 0) ===
        value.size,
    {
      message:
        'La taille des séquences doit correspondre à la taille de l’import.',
    },
  );
// PATCH must not inject creation defaults into unspecified fields.
export const patchVideo = fields.partial();
