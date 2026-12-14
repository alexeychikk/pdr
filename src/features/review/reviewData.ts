import { loadAllModuleContent } from '../../content/load';
import { buildReviewCatalog, type ReviewCatalog } from './reviewItems';

let cached: Promise<ReviewCatalog> | undefined;

/** Every flashcard and deck, built once per session. */
export function loadReviewCatalog(): Promise<ReviewCatalog> {
  cached ??= loadAllModuleContent().then(buildReviewCatalog);
  return cached;
}
