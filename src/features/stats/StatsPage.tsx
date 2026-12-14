import { useState } from 'react';
import { useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { ProgressBar } from '../../components/ProgressBar/ProgressBar';
import { useProgress } from '../../progress/store';
import { loadCourseData } from '../course/courseData';
import { ANSWER_FORMS, DAY_FORMS, percent, plural, streakLabel } from './labels';
import { levelFor, totalXp, XP_PER_LEVEL } from './level';
import { AccuracyMeter, ActivityBars, SectionLink, WeakTopicList } from './StatsParts';
import { currentStreak, isActiveDay, longestStreak, recentDays } from './streak';
import { moduleTopics, signGroupTopics, topicTrainingHref } from './topicSources';
import { topicAccuracies, weakTopics, type TopicAccuracy } from './topics';
import { ButtonLink } from '../../components/Button/Button';
import styles from './stats.module.css';

export async function loader() {
  const { contents } = await loadCourseData();
  return { contents };
}

const ACTIVITY_DAYS = 28;

function AccuracyTable({ caption, topics }: { caption: string; topics: readonly TopicAccuracy[] }) {
  return (
    <table className={styles.table}>
      <caption className={styles.visuallyHidden}>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Тема</th>
          <th scope="col">Точність</th>
          <th scope="col">
            <span className={styles.visuallyHidden}>Дія</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {topics.map((topic) => (
          <tr key={`${topic.kind}-${topic.id}`}>
            <th scope="row">{topic.title}</th>
            <td>
              {topic.accuracy === undefined ? (
                <span className={styles.meta}>немає відповідей</span>
              ) : (
                <span className={styles.accuracyCell}>
                  <AccuracyMeter accuracy={topic.accuracy} label={`Точність: ${topic.title}`} />
                  <span className={styles.meta}>
                    {percent(topic.accuracy)} · {plural(topic.attempts, ANSWER_FORMS)}
                  </span>
                </span>
              )}
            </td>
            <td>
              <ButtonLink
                variant="ghost"
                size="sm"
                to={topicTrainingHref(topic)}
                aria-label={`Потренувати: ${topic.title}`}
              >
                Потренувати
              </ButtonLink>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** «Статистика»: totals, activity by day, weakest topics, accuracy by module and sign group. */
export function StatsPage() {
  const { contents } = useLoaderData<typeof loader>();
  const progress = useProgress((value) => value);
  const [now] = useState(() => new Date());
  const xp = totalXp(progress.daily);
  const level = levelFor(xp);
  const days = Object.values(progress.daily);
  const answered = days.reduce((sum, day) => sum + day.answered, 0);
  const correct = days.reduce((sum, day) => sum + day.correct, 0);
  const activeDays = days.filter((day) => isActiveDay(day)).length;
  const modules = topicAccuracies(moduleTopics(contents), progress.questions).filter(
    (topic) => (contents[topic.id]?.questions.length ?? 0) > 0,
  );
  const signGroups = topicAccuracies(signGroupTopics(), progress.questions);
  const weak = weakTopics([...modules, ...signGroups], 5);

  return (
    <section className={styles.page}>
      <h1>Статистика</h1>

      <dl className={styles.tiles}>
        <div className={styles.tile}>
          <dt>Рівень {level.level}</dt>
          <dd className={styles.tileValue}>{xp} XP</dd>
          <dd>
            <ProgressBar
              value={(level.intoLevel / XP_PER_LEVEL) * 100}
              label={`До рівня ${String(level.level + 1)}: ще ${String(level.toNext)} XP`}
            />
          </dd>
        </div>
        <div className={styles.tile}>
          <dt>Серія</dt>
          <dd className={styles.tileValue}>{streakLabel(currentStreak(progress.daily, now))}</dd>
          <dd className={styles.meta}>
            Найдовша: {plural(longestStreak(progress.daily), DAY_FORMS)}
          </dd>
        </div>
        <div className={styles.tile}>
          <dt>Відповіді</dt>
          <dd className={styles.tileValue}>{answered}</dd>
          <dd className={styles.meta}>
            {answered > 0 ? `правильних ${percent(correct / answered)}` : 'ще немає'}
          </dd>
        </div>
        <div className={styles.tile}>
          <dt>Днів із заняттями</dt>
          <dd className={styles.tileValue}>{activeDays}</dd>
          <dd>
            <SectionLink to={paths.achievements()}>Досягнення</SectionLink>
          </dd>
        </div>
      </dl>

      <section className={styles.card} aria-labelledby="stats-activity">
        <h2 id="stats-activity" className={styles.cardHeading}>
          Активність за {ACTIVITY_DAYS} днів
        </h2>
        <ActivityBars
          days={recentDays(progress.daily, now, ACTIVITY_DAYS)}
          label="XP за днями"
          wide
        />
        <p className={styles.meta}>Стовпці — XP за день, останній — сьогодні.</p>
      </section>

      <section className={styles.card} aria-labelledby="stats-weak">
        <h2 id="stats-weak" className={styles.cardHeading}>
          Найслабші теми
        </h2>
        {weak.length > 0 ? (
          <WeakTopicList topics={weak} />
        ) : (
          <p className={styles.meta}>
            Слабкі теми з’являться, коли ви відповісте хоча б на 5 питань у темі й помилитеся.
          </p>
        )}
      </section>

      <section className={styles.card} aria-labelledby="stats-modules">
        <h2 id="stats-modules" className={styles.cardHeading}>
          Точність за модулями
        </h2>
        <AccuracyTable caption="Точність за модулями" topics={modules} />
      </section>

      <section className={styles.card} aria-labelledby="stats-signs">
        <h2 id="stats-signs" className={styles.cardHeading}>
          Точність за групами знаків
        </h2>
        <AccuracyTable caption="Точність за групами знаків" topics={signGroups} />
      </section>
    </section>
  );
}

export { StatsPage as Component };
