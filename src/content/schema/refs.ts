import { z } from 'zod';

/**
 * Typed pointer from content to an addressable entity:
 * `p:10.3` rule point, `sec:10` rules section, `sign:2.1` road sign, `mark:1.1` road marking,
 * `term:<slug>` glossary term, `light:<slug>` traffic-light signal, `reg:<slug>` regulator signal.
 */
export const REF_KINDS = ['p', 'sec', 'sign', 'mark', 'term', 'light', 'reg'] as const;
export type RefKind = (typeof REF_KINDS)[number];
export type Ref = `${RefKind}:${string}`;

export const REF_PATTERN = /^(p|sec|sign|mark|term|light|reg):([0-9a-z.-]+)$/;

export const refSchema = z
  .string()
  .regex(REF_PATTERN, 'Очікується посилання виду p:10.3, sign:2.1, term:doroha')
  .transform((value) => value as Ref);

export function refOfKind(...kinds: RefKind[]) {
  return refSchema.refine((ref) => kinds.includes(parseRef(ref).kind), {
    error: `Дозволені лише посилання типів: ${kinds.join(', ')}`,
  });
}

export function parseRef(ref: Ref): { kind: RefKind; id: string } {
  const match = REF_PATTERN.exec(ref);
  if (!match) throw new Error(`Invalid ref: ${ref}`);
  return { kind: match[1] as RefKind, id: match[2] as string };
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
