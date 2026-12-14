/**
 * Typed pointer from content to an addressable entity:
 * `p:10.3` rule point, `sec:10` rules section, `sign:2.1` road sign, `mark:1.1` road marking,
 * `term:<slug>` glossary term, `light:<slug>` traffic-light signal, `reg:<slug>` regulator signal.
 */
export const REF_KINDS = ['p', 'sec', 'sign', 'mark', 'term', 'light', 'reg'] as const;
export type RefKind = (typeof REF_KINDS)[number];
export type Ref = `${RefKind}:${string}`;

export const REF_PATTERN = /^(p|sec|sign|mark|term|light|reg):([0-9a-z.-]+)$/;

export function parseRef(ref: Ref): { kind: RefKind; id: string } {
  const match = REF_PATTERN.exec(ref);
  if (!match) throw new Error(`Invalid ref: ${ref}`);
  return { kind: match[1] as RefKind, id: match[2] as string };
}
