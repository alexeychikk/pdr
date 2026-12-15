import { z } from 'zod';
import { catalogCodeSchema, commonsFileSchema, slugSchema } from './fields';

export const licenseSchema = z.object({
  id: slugSchema,
  name: z.string().min(1),
  url: z.url(),
});

/** A sign image that is not public domain and needs attribution in the app. */
export const signAttributionSchema = z.object({
  /** Sign code; the file is the sign's catalog image. */
  sign: catalogCodeSchema,
  /** Title of the source file on Wikimedia Commons, e.g. `UA road sign 1.4.1.svg`. */
  commonsFile: z
    .string()
    .regex(/^[^/#?]+\.svg$/, 'Очікується назва файлу Commons, напр. UA road sign 2.1.svg'),
  author: z.string().min(1),
  license: slugSchema,
});

/** Free licenses a Commons image shown in the app may have (ADR 0010). */
export const FREE_LICENSE_IDS = [
  'public-domain',
  'cc0-1-0',
  'cc-by-2-0',
  'cc-by-2-5',
  'cc-by-3-0',
  'cc-by-4-0',
  'cc-by-sa-2-0',
  'cc-by-sa-2-5',
  'cc-by-sa-3-0',
  'cc-by-sa-4-0',
] as const;

/** A Wikimedia Commons file the content shows by URL: its size and attribution. */
export const commonsImageAttributionSchema = z.object({
  file: commonsFileSchema,
  /** Size of the original file in pixels: sets the aspect ratio and the largest thumbnail. */
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  author: z.string().min(1),
  license: z.enum(FREE_LICENSE_IDS),
});

export const attributionsSchema = z.object({
  licenses: z.array(licenseSchema),
  signs: z.array(signAttributionSchema),
  /** Every Commons image of the learning content and glossary (ADR 0010). */
  images: z.array(commonsImageAttributionSchema).default([]),
});

export type License = z.infer<typeof licenseSchema>;
export type SignAttribution = z.infer<typeof signAttributionSchema>;
export type CommonsImageAttribution = z.infer<typeof commonsImageAttributionSchema>;
export type Attributions = z.infer<typeof attributionsSchema>;

/** URL of a Wikimedia Commons file page given the file title. */
export function commonsFileUrl(title: string): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replaceAll(' ', '_'))}`;
}
