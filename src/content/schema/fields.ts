import { z } from 'zod';
import { parseRef, REF_PATTERN, type Ref, type RefKind } from './refs';

export const refSchema = z
  .string()
  .regex(REF_PATTERN, 'Очікується посилання виду p:10.3, sign:2.1, term:doroha')
  .transform((value) => value as Ref);

export function refOfKind(...kinds: RefKind[]) {
  return refSchema.refine((ref) => kinds.includes(parseRef(ref).kind), {
    error: `Дозволені лише посилання типів: ${kinds.join(', ')}`,
  });
}

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Очікується slug: a-z, 0-9, дефіс');

/** Rule point number: `1.1`, `10.3`, `8.7.3`. Always starts with its section number. */
export const rulePointIdSchema = z
  .string()
  .regex(/^\d{1,2}(\.\d+)+$/, 'Очікується номер пункту, напр. 10.3');

/** Sign / marking code: `2.1`, `5.38.1`. */
export const catalogCodeSchema = z.string().regex(/^\d+(\.\d+)+$/, 'Очікується код, напр. 2.1');

/** Path of a media file relative to `src/content/data/media/`, e.g. `signs/2.1.svg`. */
export const mediaPathSchema = z
  .string()
  .regex(/^(signs|markings|signals|illustrations)\/[0-9a-z._-]+\.(svg|png|webp|jpg)$/);

/** Title of a Wikimedia Commons file without the `File:` prefix, e.g. `Road shoulder.jpg`. */
export const commonsFileSchema = z
  .string()
  .regex(
    /^[^/#?|[\]{}<>:]+\.(jpe?g|png|svg|webp|gif)$/i,
    'Очікується назва файлу Commons без «File:», напр. Road shoulder.jpg',
  );

/**
 * An image shown from Wikimedia Commons (ADR 0010): the file title and its alt text. Size,
 * author and license of the file are listed once in `attributions.json` (`images`).
 */
export const commonsImageSchema = z.object({
  commons: commonsFileSchema,
  alt: z.string().min(1),
});
