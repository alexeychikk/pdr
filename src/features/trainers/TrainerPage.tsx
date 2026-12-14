import { useLoaderData, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { loadCatalogTexts } from '../../content/load';
import { CatalogQuiz } from './CatalogQuiz';
import { parseCatalogTrainer } from './catalogTrainers';
import { RegulatorTrainer } from './RegulatorTrainer';
import { TrafficLightTrainer } from './TrafficLightTrainer';

export async function loader({ params }: LoaderFunctionArgs) {
  const trainer = params.trainer ?? '';
  const catalog = parseCatalogTrainer(trainer);
  if (catalog) {
    await loadCatalogTexts();
    return { trainer, catalog };
  }
  if (trainer === 'traffic-light' || trainer === 'regulator')
    return { trainer, catalog: undefined };
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router renders thrown responses as 404
  throw new Response('Not found', { status: 404 });
}

export function TrainerPage() {
  const { trainer, catalog } = useLoaderData<typeof loader>();
  const [searchParams] = useSearchParams();
  const quiz = searchParams.get('mode') === 'quiz';
  const group = searchParams.get('group') ?? undefined;
  if (catalog) {
    return (
      <CatalogQuiz
        key={`${trainer}-${group ?? ''}`}
        kind={catalog.kind}
        mode={catalog.mode}
        group={group}
      />
    );
  }
  return trainer === 'regulator' ? (
    <RegulatorTrainer key={String(quiz)} quiz={quiz} />
  ) : (
    <TrafficLightTrainer key={String(quiz)} quiz={quiz} />
  );
}

export { TrainerPage as Component };
