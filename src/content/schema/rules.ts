import { z } from 'zod';
import { commonsImageSchema, mediaPathSchema, rulePointIdSchema, slugSchema } from './fields';
import { richTextSchema } from './richText';

/** Date a text was taken from its source, `YYYY-MM-DD`. */
const retrievedAtSchema = z.iso.date();

export const ruleNoteSchema = z.object({
  /** Heading as printed in the rules. */
  title: z.enum(['Примітка', 'Примітки']),
  text: richTextSchema,
});

export const rulePointItemSchema = z.object({
  /** Sub-item label as printed in the rules: `а`, `б`, `1`. */
  label: z.string().min(1),
  text: richTextSchema,
  /** Illustrations of the sub-item (tables, plates), shown after its text. */
  images: z.array(mediaPathSchema).optional(),
  /** Note printed right after the sub-item, before the next one. */
  note: ruleNoteSchema.optional(),
});

export const videoSchema = z.object({
  youtubeId: z.string().regex(/^[\w-]{11}$/),
  title: z.string().min(1),
});

export const rulePointSchema = z.object({
  /** Global, unique rule point number: `10.3`, `8.7.3`. Must start with the section number. */
  id: rulePointIdSchema,
  /** Text before the sub-items (the whole point when it has none). */
  text: richTextSchema,
  items: z.array(rulePointItemSchema).optional(),
  /** Paragraphs that follow the sub-items. */
  tail: richTextSchema.optional(),
  /** Note printed after the last sub-item (or after the text of a point without sub-items). */
  note: ruleNoteSchema.optional(),
  /** Illustrations of the point, shown after its text. */
  images: z.array(mediaPathSchema).optional(),
  /** Videos the source publishes for the point (section 35). */
  videos: z.array(videoSchema).optional(),
});

/**
 * One section of the rules (`rules/NN.json`). Sections 33 (signs) and 34 (markings) have
 * kind `signs` / `markings`: their points hold the official text per sign group / marking kind,
 * while the per-sign entries with images live in the catalogs (their codes clash with point ids).
 */
export const rulesSectionSchema = z
  .object({
    number: z.number().int().min(1).max(35),
    title: z.string().min(1),
    kind: z.enum(['rules', 'signs', 'markings']).default('rules'),
    intro: z.array(richTextSchema).default([]),
    points: z.array(rulePointSchema),
    sourceUrl: z.url(),
    retrievedAt: retrievedAtSchema.optional(),
  })
  .superRefine((section, ctx) => {
    section.points.forEach((point, index) => {
      if (!point.id.startsWith(`${section.number}.`)) {
        ctx.addIssue({
          code: 'custom',
          path: ['points', index, 'id'],
          message: `Пункт ${point.id} має починатися з номера розділу ${section.number}.`,
        });
      }
    });
  });

export const glossaryTermSchema = z.object({
  id: slugSchema,
  term: z.string().min(1),
  /** Lower-case word forms highlighted in rule text (inflections, plural). Includes the base form. */
  forms: z.array(z.string().min(1)).min(1),
  definition: richTextSchema,
  /** Rule point that defines the term, normally `p:1.10`. */
  ref: z.string().regex(/^p:\d{1,2}(\.\d+)+$/),
  /** Curated illustration of the term (kept by the rules import like `forms`). */
  image: commonsImageSchema.optional(),
});

export const glossarySchema = z.object({
  sourceUrl: z.url().optional(),
  retrievedAt: retrievedAtSchema.optional(),
  terms: z.array(glossaryTermSchema),
});

export type RulePoint = z.infer<typeof rulePointSchema>;
export type RulesSection = z.infer<typeof rulesSectionSchema>;
export type Video = z.infer<typeof videoSchema>;
export type GlossaryTerm = z.infer<typeof glossaryTermSchema>;
export type Glossary = z.infer<typeof glossarySchema>;
