import { useEffect } from 'react';
import { useLoaderData } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { course, loadModuleContent, resolveMedia } from '../../content/load';
import { useProgress, useProgressStore } from '../../progress/store';
import { DAILY_GOAL_OPTIONS, goalLabel } from '../stats/goals';
import { markOnboardingSeen } from './onboarding';
import styles from './welcome.module.css';

export async function loader() {
  const firstModule = course.modules[0];
  if (!firstModule) return { startHref: paths.home() };
  const content = await loadModuleContent(firstModule.id);
  const firstLesson = content.lessons[0];
  return {
    startHref: firstLesson
      ? paths.lesson(firstModule.id, firstLesson.id)
      : paths.module(firstModule.id),
  };
}

const logo = resolveMedia({ ref: 'sign:2.3' });

/** First-launch screen (design §3): what the app is and how much to learn per day. */
export function WelcomePage() {
  const { startHref } = useLoaderData<typeof loader>();
  const dailyGoalXp = useProgress((progress) => progress.settings.dailyGoalXp);
  const updateSettings = useProgressStore((state) => state.updateSettings);

  useEffect(() => {
    markOnboardingSeen();
  }, []);

  return (
    <section className={styles.page}>
      <header className={styles.hero}>
        {logo && <img className={styles.logo} src={logo.url} alt="" width={64} height={64} />}
        <h1 className={styles.title}>Вивчайте ПДР крок за кроком</h1>
        <p className={styles.subtitle}>
          Короткі уроки, тренажери й іспит як у сервісному центрі МВС
        </p>
      </header>

      <fieldset className={styles.goals}>
        <legend className={styles.legend}>Скільки часу на день?</legend>
        {DAILY_GOAL_OPTIONS.map((option) => (
          <label key={option.xp} className={styles.goal}>
            <input
              type="radio"
              name="daily-goal"
              value={option.xp}
              checked={option.xp === dailyGoalXp}
              onChange={() => {
                updateSettings({ dailyGoalXp: option.xp });
              }}
            />
            <span className={styles.goalName}>{option.name}</span>
            <span className={styles.goalMeta}>{goalLabel(option)}</span>
          </label>
        ))}
      </fieldset>

      <p className={styles.info}>
        Прогрес зберігається лише в цьому браузері. Його можна експортувати в налаштуваннях.
      </p>

      <div className={styles.actions}>
        <ButtonLink variant="primary" size="lg" block to={startHref}>
          Почати перший урок
        </ButtonLink>
        <ButtonLink variant="ghost" block to={paths.home()}>
          Спершу роздивлюся
        </ButtonLink>
      </div>
    </section>
  );
}

export { WelcomePage as Component };
