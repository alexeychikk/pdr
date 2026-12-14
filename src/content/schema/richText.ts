import { z } from 'zod';

/**
 * Rich text: plain Ukrainian text with a minimal inline markup.
 * - `[знак 2.1](sign:2.1)` — link to any ref (see refs.ts);
 * - `**важливо**` — emphasis;
 * - a blank line (`\n\n`) separates paragraphs; a single `\n` is a line break.
 * Glossary terms are also highlighted automatically by their `forms`, so explicit
 * `term:` links are only needed where automatic matching is ambiguous.
 */
export const richTextSchema = z.string().trim().min(1);
export type RichText = z.infer<typeof richTextSchema>;
