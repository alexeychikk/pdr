import { z } from 'zod';
import { mediaPathSchema, rulePointIdSchema, slugSchema } from './refs';
import { richTextSchema } from './richText';

export const rulePointItemSchema = z.object({
  /** Sub-item label as printed in the rules: `а`, `б`, `1`. */
  label: z.string().min(1),
  text: richTextSchema,
});

export const rulePointSchema = z.object({
  /** Global, unique rule point number: `10.3`, `8.7.3`. Must start with the section number. */
  id: rulePointIdSchema,
  text: richTextSchema,
  items: z.array(rulePointItemSchema).optional(),
  note: richTextSchema.optional(),
  image: mediaPathSchema.optional(),
});

/**
 * One section of the rules (`rules/NN.json`). Sections 33 (signs) and 34 (markings) have
 * kind `signs` / `markings`: their list lives in the catalog, the section holds only its intro.
 */
export const rulesSectionSchema = z
  .object({
    number: z.number().int().min(1).max(35),
    title: z.string().min(1),
    kind: z.enum(['rules', 'signs', 'markings']).default('rules'),
    intro: z.array(richTextSchema).default([]),
    points: z.array(rulePointSchema),
    sourceUrl: z.url(),
  })
  .superRefine((section, ctx) => {
    if (section.kind !== 'rules' && section.points.length > 0) {
      ctx.addIssue({
        code: 'custom',
        message: `Розділ ${section.number}: пункти знаків/розмітки зберігаються в каталозі`,
      });
    }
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
});

export const glossarySchema = z.object({ terms: z.array(glossaryTermSchema) });

export type RulePoint = z.infer<typeof rulePointSchema>;
export type RulesSection = z.infer<typeof rulesSectionSchema>;
export type GlossaryTerm = z.infer<typeof glossaryTermSchema>;
export type Glossary = z.infer<typeof glossarySchema>;
