import { useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { course } from '../../content/load';
import { richTextToPlain } from '../../content/richText';
import { useProgress } from '../../progress/store';
import { MISTAKE_CLEAR_STREAK } from '../../progress/updates';
import { moduleTitle } from '../course/courseData';
import { loader } from './mistakesData';
import { groupByModule, MISTAKES_SESSION_SIZE, mistakesQueue } from './mistakesQueue';
import styles from './mistakes.module.css';

export { loader };

const dayFormat = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'short' });

function questionsLabel(count: number): string {
  const rule = new Intl.PluralRules('uk').select(count);
  const word = rule === 'one' ? 'питання' : rule === 'few' ? 'питання' : 'питань';
  return `${String(count)} ${word}`;
}

export function MistakesPage() {
  const { bank } = useLoaderData<typeof loader>();
  const mistakes = useProgress((progress) => progress.mistakes);
  const queue = mistakesQueue(mistakes, (id) => bank.get(id)?.moduleId);
  const groups = groupByModule(
    queue,
    course.modules.map((module) => module.id),
  );

  if (queue.length === 0) {
    return (
      <section className={styles.empty}>
        <h1>Робота над помилками</h1>
        <p className={styles.emptyIcon} aria-hidden="true">
          ✓
        </p>
        <h2>Помилок немає 🎉</h2>
        <p>Тут з’являтимуться питання, на які ви відповіли неправильно.</p>
        <ButtonLink variant="primary" size="lg" to={paths.topicTests()}>
          Пройти тест за темою
        </ButtonLink>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <h1>Робота над помилками</h1>
      <p className={styles.meta}>
        {questionsLabel(queue.length)} у черзі. Питання виходить із черги після{' '}
        {MISTAKE_CLEAR_STREAK} правильних відповідей поспіль тут.
      </p>
      <ButtonLink variant="primary" size="lg" block to={paths.mistakesSession()}>
        Розібрати всі ({Math.min(queue.length, MISTAKES_SESSION_SIZE)})
      </ButtonLink>
      {groups.map((group) => (
        <details key={group.moduleId} className={styles.group} open={groups.length === 1}>
          <summary>
            <span>{moduleTitle(group.moduleId)}</span>
            <span className={styles.count}>{group.items.length}</span>
          </summary>
          <ul className={styles.list}>
            {group.items.map((item) => {
              const question = bank.get(item.questionId)?.question;
              return (
                <li key={item.questionId} className={styles.row}>
                  <span className={styles.prompt}>
                    {question ? richTextToPlain(question.prompt) : item.questionId}
                  </span>
                  <span className={styles.meta}>
                    {dayFormat.format(new Date(item.addedAt))} · {item.streak}/
                    {MISTAKE_CLEAR_STREAK} правильних
                  </span>
                </li>
              );
            })}
          </ul>
          <ButtonLink variant="secondary" to={paths.mistakesSession(group.moduleId)}>
            Тренувати тему
          </ButtonLink>
        </details>
      ))}
    </section>
  );
}

export { MistakesPage as Component };
