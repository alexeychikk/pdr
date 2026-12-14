import { useState } from 'react';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import type { ModuleContent } from '../../content/schema';
import { localDayKey } from '../../progress/exportImport';
import { useProgress } from '../../progress/store';
import { course, moduleOutline } from '../../content/load';
import type { ModuleState } from '../course/moduleStatus';
import { CARD_FORMS, minutesFor } from '../review/labels';
import { todayQueue } from '../review/queue';
import type { ReviewCatalog } from '../review/reviewItems';
import { recentAchievements } from './achievements';
import { greeting, plural, QUESTION_FORMS, streakLabel } from './labels';
import { nextStep, type NextStep } from './nextStep';
import { examCorrect, examReadiness } from './readiness';
import { ActivityBars, AchievementBadge, GoalRing, SectionLink, WeakTopicList } from './StatsParts';
import { currentStreak, dailyGoal, isStreakAtRisk, recentDays } from './streak';
import { moduleTopics, signGroupTopics } from './topicSources';
import { topicAccuracies, weakTopics } from './topics';
import styles from './stats.module.css';

interface DashboardProps {
  modules: readonly ModuleState[];
  contents: Readonly<Record<string, ModuleContent>>;
  catalog: ReviewCatalog;
}

function moduleLabel(moduleId: string): string {
  const index = course.modules.findIndex((module) => module.id === moduleId);
  return `Модуль ${String(index + 1)} · ${course.modules[index]?.title ?? moduleId}`;
}

function StepCard({ step, modules }: { step: NextStep; modules: DashboardProps['modules'] }) {
  let overline = 'Продовжити';
  let title: string;
  let detail: string | undefined;
  let action: string;
  let to: string;
  let percentDone: number | undefined;
  switch (step.kind) {
    case 'lesson': {
      const lessons = moduleOutline(step.moduleId);
      const index = lessons.findIndex((lesson) => lesson.id === step.lessonId);
      title = moduleLabel(step.moduleId);
      detail = `Урок ${String(index + 1)} з ${String(lessons.length)}: ${lessons[index]?.title ?? ''}`;
      action = step.started ? 'Продовжити' : 'Почати';
      to = paths.lesson(step.moduleId, step.lessonId);
      percentDone = modules.find((state) => state.id === step.moduleId)?.percent;
      break;
    }
    case 'module-test':
      title = moduleLabel(step.moduleId);
      detail = 'Усі уроки пройдено — залишився тест модуля';
      action = 'Пройти тест модуля';
      to = paths.moduleTest(step.moduleId);
      break;
    case 'mistakes':
      overline = 'Курс пройдено 🎉';
      title = 'Розберіть помилки';
      detail = `У роботі над помилками ${plural(step.count, QUESTION_FORMS)}`;
      action = 'Розібрати';
      to = paths.mistakes();
      break;
    case 'review':
      overline = 'Курс пройдено 🎉';
      title = 'Повторіть картки';
      detail = `На сьогодні ${plural(step.count, CARD_FORMS)}`;
      action = 'Почати повторення';
      to = paths.reviewSession();
      break;
    case 'exam':
      overline = 'Курс пройдено 🎉';
      title = 'Перевірте себе на іспиті';
      detail = '20 питань · 20 хвилин · не більше 2 помилок';
      action = 'Пройти іспит';
      to = paths.exam();
      break;
  }
  return (
    <section className={`${styles.card} ${styles.continueCard}`} aria-labelledby="dash-continue">
      <h2 id="dash-continue" className={styles.overline}>
        {overline}
      </h2>
      <p className={styles.cardTitle}>{title}</p>
      {detail && <p className={styles.meta}>{detail}</p>}
      {percentDone !== undefined && percentDone > 0 && (
        <p className={styles.meta}>Модуль пройдено на {percentDone}%</p>
      )}
      <ButtonLink variant="primary" size="lg" to={to} className={styles.cardAction}>
        {action} ▸
      </ButtonLink>
    </section>
  );
}

/** Keeps the dashboard's place while the course content loads. */
export function DashboardPlaceholder() {
  return (
    <div className={`${styles.dashboard} ${styles.dashboardPlaceholder}`} role="status">
      <p className={styles.greeting}>Завантаження…</p>
    </div>
  );
}

/** Home dashboard (design §4): goal and streak, next step, review, weak topics, exam, badges. */
export function Dashboard({ modules, contents, catalog }: DashboardProps) {
  const progress = useProgress((value) => value);
  const [now] = useState(() => new Date());
  const goal = dailyGoal(progress, now);
  const streak = currentStreak(progress.daily, now);
  const atRisk = isStreakAtRisk(progress.daily, now);
  const week = recentDays(progress.daily, now, 7);
  const queue = todayQueue(catalog, progress, now);
  const reviewCount = queue.due.length + queue.fresh.length;
  const mistakesCount = Object.keys(progress.mistakes).length;
  const step = nextStep({ modules, reviewCount, mistakesCount });
  const completedModules = modules.filter((state) => state.status === 'completed').length;
  const readiness = examReadiness(progress.exams, completedModules, modules.length);
  const weak = weakTopics(
    topicAccuracies([...moduleTopics(contents), ...signGroupTopics()], progress.questions),
  );
  const badges = recentAchievements(progress).slice(0, 5);
  const todayKey = localDayKey(now);

  return (
    <div className={styles.dashboard}>
      <p className={styles.greeting}>{greeting(now)}</p>
      <div className={styles.dashGrid}>
        <div className={styles.dashMain}>
          <StepCard step={step} modules={modules} />

          <section className={styles.card} aria-labelledby="dash-review">
            <h2 id="dash-review" className={styles.cardHeading}>
              Повторення на сьогодні
            </h2>
            {reviewCount > 0 ? (
              <>
                <p className={styles.meta}>
                  {plural(reviewCount, CARD_FORMS)} · ≈ {minutesFor(reviewCount)} хв
                </p>
                <ButtonLink
                  variant="secondary"
                  to={paths.reviewSession()}
                  className={styles.cardAction}
                >
                  Почати
                </ButtonLink>
              </>
            ) : (
              <p className={styles.meta}>
                {Object.keys(progress.srs).length > 0
                  ? 'На сьогодні все повторено ✓'
                  : 'Картки з’являться після перших уроків.'}
              </p>
            )}
          </section>

          <section className={styles.card} aria-labelledby="dash-weak">
            <div className={styles.cardHead}>
              <h2 id="dash-weak" className={styles.cardHeading}>
                Слабкі теми
              </h2>
              <SectionLink to={paths.stats()}>Статистика</SectionLink>
            </div>
            {weak.length > 0 ? (
              <WeakTopicList topics={weak} />
            ) : (
              <p className={styles.meta}>
                Слабкі теми з’являться, коли ви відповісте хоча б на 5 питань у темі й помилитеся.
              </p>
            )}
          </section>
        </div>

        <div className={styles.dashSide}>
          <section className={`${styles.card} ${styles.goalCard}`} aria-labelledby="dash-goal">
            <h2 id="dash-goal" className={styles.cardHeading}>
              Щоденна мета
            </h2>
            <div className={styles.goal}>
              <GoalRing goal={goal} />
              <div className={styles.goalText}>
                {goal.done ? (
                  <p className={styles.goalDone}>Мету виконано ✓</p>
                ) : (
                  <p>ще {goal.remaining} XP</p>
                )}
                <p className={styles.streakChip}>
                  <span aria-hidden="true">🔥</span>{' '}
                  {streak > 0 ? streakLabel(streak) : 'Серія ще не почалась'}
                </p>
                {atRisk && (
                  <p className={styles.warning}>Займіться сьогодні, щоб не втратити серію</p>
                )}
              </div>
            </div>
            <ActivityBars key={todayKey} days={week} label="XP за тиждень" />
          </section>

          {mistakesCount > 0 && (
            <section className={`${styles.card} ${styles.notice}`} aria-labelledby="dash-mistakes">
              <h2 id="dash-mistakes" className={styles.cardHeading}>
                Робота над помилками
              </h2>
              <p className={styles.meta}>
                У роботі над помилками {plural(mistakesCount, QUESTION_FORMS)}
              </p>
              <ButtonLink
                variant="secondary"
                size="sm"
                to={paths.mistakes()}
                className={styles.cardAction}
              >
                Розібрати
              </ButtonLink>
            </section>
          )}

          <section className={styles.card} aria-labelledby="dash-exam">
            <h2 id="dash-exam" className={styles.cardHeading}>
              Готовність до іспиту
            </h2>
            {readiness.percent !== undefined ? (
              <p className={styles.bigNumber}>{readiness.percent}%</p>
            ) : (
              <p className={styles.meta}>Ще не складали іспит</p>
            )}
            {readiness.lastAttempt && (
              <p className={styles.meta}>
                Останній іспит: {examCorrect(readiness.lastAttempt)}/
                {readiness.lastAttempt.questionIds.length}{' '}
                {readiness.lastAttempt.passed ? '✓ складено' : '✕ не складено'}
              </p>
            )}
            <p className={styles.meta}>
              Пройдено модулів: {completedModules} з {modules.length}
            </p>
            <ButtonLink variant="secondary" to={paths.exam()} className={styles.cardAction}>
              Пройти іспит
            </ButtonLink>
          </section>

          <section className={styles.card} aria-labelledby="dash-badges">
            <div className={styles.cardHead}>
              <h2 id="dash-badges" className={styles.cardHeading}>
                Досягнення
              </h2>
              <SectionLink to={paths.achievements()}>Усі</SectionLink>
            </div>
            {badges.length > 0 ? (
              <ul className={styles.badgeRow}>
                {badges.map((achievement) => (
                  <li key={achievement.id}>
                    <AchievementBadge
                      achievement={achievement}
                      unlockedAt={progress.achievements[achievement.id]}
                      compact
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.meta}>Перше досягнення — за перший завершений урок.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
