import { z } from 'zod';
import { catalogCodeSchema, mediaPathSchema, refOfKind, slugSchema } from './fields';
import { richTextSchema } from './richText';

const ruleRefs = z.array(refOfKind('p', 'sec')).default([]);

export const signGroupSchema = z.object({
  /** 1 попереджувальні, 2 пріоритету, 3 заборонні, 4 наказові, 5 інформаційно-вказівні, 6 сервісу, 7 таблички. */
  id: z.number().int().min(1).max(7),
  title: z.string().min(1),
  description: richTextSchema.optional(),
});

export const signSchema = z.object({
  /** Official code, also the id: `2.1`, `5.38.1`. */
  id: catalogCodeSchema,
  group: z.number().int().min(1).max(7),
  name: z.string().min(1),
  image: mediaPathSchema,
  /** Official text from section 33 and an optional plain-language explanation. */
  description: richTextSchema,
  explanation: richTextSchema.optional(),
  rules: ruleRefs,
  related: z.array(refOfKind('sign', 'mark')).default([]),
});

export const signsCatalogSchema = z.object({
  groups: z.array(signGroupSchema),
  signs: z.array(signSchema),
});

export const markingGroupSchema = z.object({
  id: z.enum(['horizontal', 'vertical']),
  title: z.string().min(1),
  description: richTextSchema.optional(),
});

export const markingSchema = z.object({
  /** Official code: horizontal `1.x`, vertical `2.x`. */
  id: catalogCodeSchema,
  group: z.enum(['horizontal', 'vertical']),
  name: z.string().min(1),
  image: mediaPathSchema,
  description: richTextSchema,
  explanation: richTextSchema.optional(),
  rules: ruleRefs,
  related: z.array(refOfKind('sign', 'mark')).default([]),
});

export const markingsCatalogSchema = z.object({
  groups: z.array(markingGroupSchema),
  markings: z.array(markingSchema),
});

export const trafficLightSignalSchema = z.object({
  id: slugSchema,
  /** Kind of light, e.g. `vehicle`, `arrow-section`, `pedestrian`, `tram`, `reversible`, `railway`. */
  category: slugSchema,
  name: z.string().min(1),
  image: mediaPathSchema,
  meaning: richTextSchema,
  rules: ruleRefs,
});

export const trafficLightsCatalogSchema = z.object({ signals: z.array(trafficLightSignalSchema) });

export const regulatorSignalSchema = z.object({
  id: slugSchema,
  name: z.string().min(1),
  image: mediaPathSchema,
  meaning: richTextSchema,
  /** What each side of the regulator may do, for the interactive trainer. */
  sides: z
    .array(
      z.object({
        side: z.enum(['front', 'back', 'left', 'right']),
        vehicles: richTextSchema,
        pedestrians: richTextSchema,
      }),
    )
    .default([]),
  rules: ruleRefs,
});

export const regulatorCatalogSchema = z.object({ signals: z.array(regulatorSignalSchema) });

export type Sign = z.infer<typeof signSchema>;
export type SignGroup = z.infer<typeof signGroupSchema>;
export type SignsCatalog = z.infer<typeof signsCatalogSchema>;
export type Marking = z.infer<typeof markingSchema>;
export type MarkingsCatalog = z.infer<typeof markingsCatalogSchema>;
export type TrafficLightSignal = z.infer<typeof trafficLightSignalSchema>;
export type TrafficLightsCatalog = z.infer<typeof trafficLightsCatalogSchema>;
export type RegulatorSignal = z.infer<typeof regulatorSignalSchema>;
export type RegulatorCatalog = z.infer<typeof regulatorCatalogSchema>;

/** Long texts of a sign or marking, loaded apart from the catalog index. */
export type CatalogText = Pick<Sign, 'description' | 'explanation'>;
export type SignSummary = Omit<Sign, keyof CatalogText>;
export type MarkingSummary = Omit<Marking, keyof CatalogText>;
export type SignsIndex = Omit<SignsCatalog, 'signs'> & { signs: SignSummary[] };
export type MarkingsIndex = Omit<MarkingsCatalog, 'markings'> & { markings: MarkingSummary[] };
