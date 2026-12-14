import { loadAllModuleContent, loadCatalogTexts } from '../../content/load';
import { buildReviewCatalog, type ReviewCatalog } from './reviewItems';

let cached: Promise<ReviewCatalog> | undefined;

/** Every flashcard and deck, built once per session. */
export function loadReviewCatalog(): Promise<ReviewCatalog> {
  cached ??= Promise.all([loadAllModuleContent(), loadCatalogTexts()]).then(([contents, texts]) =>
    buildReviewCatalog(contents, texts),
  );
  return cached;
}
