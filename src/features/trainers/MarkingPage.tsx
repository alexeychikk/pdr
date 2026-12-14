import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { loadCatalogTexts } from '../../content/load';
import { findCatalogEntry } from './catalogQuiz';
import { CatalogEntryView } from './CatalogEntryView';

export async function loader({ params }: LoaderFunctionArgs) {
  const entry = findCatalogEntry('mark', params.markingId);
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  if (!entry) throw new Response('Not found', { status: 404 });
  await loadCatalogTexts();
  return { entry };
}

export function MarkingPage() {
  const { entry } = useLoaderData<typeof loader>();
  return <CatalogEntryView key={entry.id} kind="mark" entry={entry} />;
}

export { MarkingPage as Component };
