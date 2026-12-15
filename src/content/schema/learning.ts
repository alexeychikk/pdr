import { z } from 'zod';
import { commonsImageSchema, mediaPathSchema, refOfKind, refSchema, slugSchema } from './fields';
import { richTextSchema } from './richText';

/** Learning item id: `<moduleId>.<slug>`, e.g. `basics.q-who-is-driver`. Globally unique, never reused. */
export const learningIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/, 'Очікується id виду <модуль>.<slug>');

/** Supporting refs of a learning item; at least one must point into the rules or catalog. */
const sourceRefs = z
  .array(refSchema)
  .min(1, 'Потрібне хоча б одне посилання на пункт ПДР або знак');

/** An image: a media file with alt text, the image of a catalog entry or a Wikimedia Commons file. */
export const mediaSchema = z.union([
  z.object({ src: mediaPathSchema, alt: z.string().min(1) }),
  z.object({ ref: refOfKind('sign', 'mark', 'light', 'reg') }),
  commonsImageSchema,
]);

export const mnemonicSchema = z.object({
  id: learningIdSchema,
  text: richTextSchema,
  refs: sourceRefs,
});

export const lessonStepSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('thesis'),
    text: richTextSchema,
    media: mediaSchema.optional(),
    refs: sourceRefs,
  }),
  z.object({
    type: z.literal('example'),
    text: richTextSchema,
    media: mediaSchema.optional(),
    refs: sourceRefs,
  }),
  z.object({ type: z.literal('mnemonic'), mnemonic: learningIdSchema }),
  z.object({ type: z.literal('check'), question: learningIdSchema }),
]);

export const lessonSchema = z.object({
  id: learningIdSchema,
  title: z.string().min(1),
  steps: z.array(lessonStepSchema).min(1),
});

export const cardSchema = z.object({
  id: learningIdSchema,
  kind: z.enum(['term', 'fact', 'number', 'sign', 'marking', 'signal']),
  front: richTextSchema,
  back: richTextSchema,
  media: mediaSchema.optional(),
  refs: sourceRefs,
});

const optionSchema = z.object({ id: z.string().regex(/^[a-z]$/), text: richTextSchema });

const questionBase = {
  id: learningIdSchema,
  prompt: richTextSchema,
  /** Situational question: the road situation described before the prompt. */
  situation: richTextSchema.optional(),
  media: mediaSchema.optional(),
  explanation: richTextSchema,
  refs: sourceRefs,
  /** Whether the question may appear in the exam simulation. */
  exam: z.boolean().default(true),
};

export const questionSchema = z.discriminatedUnion('type', [
  z.object({
    ...questionBase,
    type: z.literal('single'),
    options: z.array(optionSchema).min(2).max(6),
    answer: z.string(),
  }),
  z.object({
    ...questionBase,
    type: z.literal('multiple'),
    options: z.array(optionSchema).min(2).max(6),
    answers: z.array(z.string()).min(1),
  }),
  z.object({ ...questionBase, type: z.literal('boolean'), answer: z.boolean() }),
  z.object({
    ...questionBase,
    type: z.literal('order'),
    /** Items in the correct order; the UI shuffles them. */
    items: z.array(optionSchema).min(2).max(8),
    exam: z.boolean().default(false),
  }),
]);

/** Learning content of one course module (`course/modules/<moduleId>.json`). */
export const moduleContentSchema = z.object({
  module: slugSchema,
  lessons: z.array(lessonSchema).default([]),
  mnemonics: z.array(mnemonicSchema).default([]),
  cards: z.array(cardSchema).default([]),
  questions: z.array(questionSchema).default([]),
});

export const courseModuleSchema = z.object({
  id: slugSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  /** What the module teaches; drives the coverage report and the "read the rules" links. */
  covers: z.object({
    sections: z.array(z.number().int().min(1).max(35)).default([]),
    signGroups: z.array(z.number().int().min(1).max(7)).default([]),
    markingGroups: z.array(z.enum(['horizontal', 'vertical'])).default([]),
    trafficLights: z.boolean().default(false),
    regulator: z.boolean().default(false),
    glossary: z.boolean().default(false),
  }),
  /** Modules that must be completed first; omitted = the previous module in the course. */
  requires: z.array(slugSchema).optional(),
});

/** Course order (`course/course.json`): modules in the order a beginner learns them. */
export const courseSchema = z.object({ modules: z.array(courseModuleSchema).min(1) });

export type Media = z.infer<typeof mediaSchema>;
export type Mnemonic = z.infer<typeof mnemonicSchema>;
export type LessonStep = z.infer<typeof lessonStepSchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionType = Question['type'];
export type ModuleContent = z.infer<typeof moduleContentSchema>;
export type CourseModule = z.infer<typeof courseModuleSchema>;
export type Course = z.infer<typeof courseSchema>;
