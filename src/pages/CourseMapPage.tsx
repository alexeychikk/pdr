import { Link } from 'react-router';
import { paths } from '../app/paths';
import { course } from '../content/load';

/** Skeleton course map: modules in learning order. Unlock state and progress come with the core ticket. */
export function CourseMapPage() {
  return (
    <section>
      <h1>Карта курсу</h1>
      <ol>
        {course.modules.map((module) => (
          <li key={module.id}>
            <Link to={paths.module(module.id)}>{module.title}</Link>
            <p>{module.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
