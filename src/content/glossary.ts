import glossaryJson from './data/glossary.json';
import type { Glossary } from './schema';

/**
 * Terms of point 1.10 with their definitions: a chunk of its own, loaded by the pages that render
 * rules text or terms (the build-time index has the term ids alone).
 */
export const glossary = glossaryJson as unknown as Glossary;
