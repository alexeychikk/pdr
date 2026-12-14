import { useState } from 'react';
import { useLoaderData, useSearchParams } from 'react-router';
import { paths } from '../../app/paths';
import { ButtonLink } from '../../components/Button/Button';
import { QuizRunner } from '../../components/Quiz/QuizRunner';
import { useToastStore } from '../../components/Toast/toastStore';
import { useProgress, useProgressStore } from '../../progress/store';
import { XP } from '../../progress/xp';
import { loader } from './mistakesData';
import { MISTAKES_SESSION_SIZE, mistakesQueue } from './mistakesQueue';
import styles from './mistakes.module.css';

export { loader };

export function MistakesSessionPage() {
  const { bank } = useLoaderData<typeof loader>();
  const [params] = useSearchParams();
  const moduleId = params.get('module') ?? undefined;
  const recordAnswer = useProgressStore((state) => state.recordAnswer);
  const addXp = useProgressStore((state) => state.addXp);
  const showToast = useToastStore((state) => state.show);
  const [questions] = useState(() =>
    mistakesQueue(
      useProgressStore.getState().progress.mistakes,
      (id) => bank.get(id)?.moduleId,
      moduleId,
    )
      .slice(0, MISTAKES_SESSION_SIZE)
      .flatMap((item) => bank.get(item.questionId)?.question ?? []),
  );
  const [fixed, setFixed] = useState<string[]>([]);

  if (questions.length === 0) {
    return (
      <section className={styles.empty}>
        <h1>Робота над помилками</h1>
        <h2>Помилок немає 🎉</h2>
        <ButtonLink variant="primary" size="lg" to={paths.mistakes()}>
          До роботи над помилками
        </ButtonLink>
      </section>
    );
  }

  return (
    <QuizRunner
      title="Робота над помилками"
      questions={questions}
      exitTo={paths.mistakes()}
      exitTitle="Вийти з сесії?"
      onAnswer={(question, correct) => {
        recordAnswer(question.id, correct, { mistakesMode: true });
        if (!correct) return 0;
        const cleared = useProgressStore.getState().progress.mistakes[question.id] === undefined;
        const xp = XP.correctAnswer + (cleared ? XP.mistakeFixed : 0);
        addXp(xp);
        if (cleared) {
          setFixed((current) => [...current, question.id]);
          showToast(`Помилку виправлено +${String(XP.mistakeFixed)} XP`);
        }
        return xp;
      }}
      summary={() => (
        <SessionSummary
          total={questions.length}
          fixed={fixed.length}
          moduleOf={(id) => bank.get(id)?.moduleId}
        />
      )}
    />
  );
}

function SessionSummary({
  total,
  fixed,
  moduleOf,
}: {
  total: number;
  fixed: number;
  moduleOf: (questionId: string) => string | undefined;
}) {
  const mistakes = useProgress((progress) => progress.mistakes);
  const left = mistakesQueue(mistakes, moduleOf).length;
  return (
    <section className={styles.empty}>
      <p className={styles.emptyIcon} aria-hidden="true">
        ✓
      </p>
      <h1>Сесію завершено</h1>
      <p>
        Виправлено {fixed} з {total}, у черзі лишилось {left}.
      </p>
      <ButtonLink variant="primary" size="lg" to={paths.mistakes()}>
        До роботи над помилками
      </ButtonLink>
    </section>
  );
}

export { MistakesSessionPage as Component };
