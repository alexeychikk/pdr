import { z } from 'zod';
import { catalogCodeSchema, slugSchema } from './fields';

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

export const attributionsSchema = z.object({
  licenses: z.array(licenseSchema),
  signs: z.array(signAttributionSchema),
});

export type License = z.infer<typeof licenseSchema>;
export type SignAttribution = z.infer<typeof signAttributionSchema>;
export type Attributions = z.infer<typeof attributionsSchema>;

/** URL of a Wikimedia Commons file page given the file title. */
export function commonsFileUrl(title: string): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replaceAll(' ', '_'))}`;
}
