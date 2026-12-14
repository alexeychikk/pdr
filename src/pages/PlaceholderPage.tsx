import { useParams } from 'react-router';

/** Temporary screen for a route whose feature is not built yet. */
export function PlaceholderPage({ title }: { title: string }) {
  const params = useParams();
  const details = Object.values(params).filter(Boolean).join(' · ');
  return (
    <section>
      <h1>{title}</h1>
      {details && <p>{details}</p>}
      <p>Цей розділ ще в розробці.</p>
    </section>
  );
}
