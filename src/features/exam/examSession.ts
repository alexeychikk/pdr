import { type Answer, isCorrect, shuffled } from '../../components/Quiz/grading';
import type { Question } from '../../content/schema';
import type { ExamAttempt } from '../../progress/schema';

/** Service-centre exam format (ADR 0003). */
export const EXAM_QUESTION_COUNT = 20;
export const EXAM_DURATION_MS = 20 * 60 * 1000;
export const EXAM_MAX_MISTAKES = 2;

export type ExamScope = 'completed' | 'all';

/** An exam in progress (kept in session storage so a reload resumes it with the same timer). */
export interface ExamRun {
  startedAt: string;
  questionIds: string[];
  answers: Record<string, Answer>;
  /** Questions postponed with «Пропустити». */
  skipped: string[];
  /** Index of the question on screen. */
  current: number;
  /** Training mode: correctness is shown right after every answer. */
  practice: boolean;
}

export interface ExamCandidate {
  question: Question;
  moduleId: string;
}

/** Exam-eligible questions of the completed modules, or of the whole course. */
export function examPool(
  candidates: Iterable<ExamCandidate>,
  scope: ExamScope,
  completedModules: ReadonlySet<string>,
): string[] {
  return [...candidates]
    .filter(
      ({ question, moduleId }) =>
        question.exam && (scope === 'all' || completedModules.has(moduleId)),
    )
    .map(({ question }) => question.id);
}

export function startExam(
  pool: readonly string[],
  now: Date,
  practice: boolean,
  random: () => number = Math.random,
): ExamRun {
  return {
    startedAt: now.toISOString(),
    questionIds: shuffled(pool, random).slice(0, EXAM_QUESTION_COUNT),
    answers: {},
    skipped: [],
    current: 0,
    practice,
  };
}

export function remainingMs(run: ExamRun, now: Date): number {
  return Math.max(0, Date.parse(run.startedAt) + EXAM_DURATION_MS - now.getTime());
}

export function wrongAnswers(run: ExamRun, questions: ReadonlyMap<string, Question>): number {
  return run.questionIds.filter((id) => {
    const answer = run.answers[id];
    const question = questions.get(id);
    return answer !== undefined && question !== undefined && !isCorrect(question, answer);
  }).length;
}

export function unansweredCount(run: ExamRun): number {
  return run.questionIds.filter((id) => run.answers[id] === undefined).length;
}

export function answerExamQuestion(run: ExamRun, answer: Answer): ExamRun {
  const id = run.questionIds[run.current];
  if (id === undefined || run.answers[id] !== undefined) return run;
  return {
    ...run,
    answers: { ...run.answers, [id]: answer },
    skipped: run.skipped.filter((skippedId) => skippedId !== id),
  };
}

/**
 * Index of the next question to show: the next unanswered one that was not skipped, then the
 * skipped ones in the order they were skipped; undefined when everything is answered.
 */
export function nextOpenIndex(run: ExamRun): number | undefined {
  const open = (index: number) => {
    const id = run.questionIds[index];
    return id !== undefined && run.answers[id] === undefined && !run.skipped.includes(id);
  };
  for (let step = 1; step <= run.questionIds.length; step += 1) {
    const index = (run.current + step) % run.questionIds.length;
    if (open(index)) return index;
  }
  const skipped = run.skipped.find(
    (id) => run.answers[id] === undefined && id !== run.questionIds[run.current],
  );
  if (skipped !== undefined) return run.questionIds.indexOf(skipped);
  const currentId = run.questionIds[run.current];
  return currentId !== undefined && run.answers[currentId] === undefined ? run.current : undefined;
}

export function goToNextOpen(run: ExamRun): ExamRun {
  const next = nextOpenIndex(run);
  return next === undefined ? run : { ...run, current: next };
}

export function skipExamQuestion(run: ExamRun): ExamRun {
  const id = run.questionIds[run.current];
  if (id === undefined || run.answers[id] !== undefined) return run;
  const skipped = [...run.skipped.filter((skippedId) => skippedId !== id), id];
  return goToNextOpen({ ...run, skipped });
}

export function goToQuestion(run: ExamRun, index: number): ExamRun {
  return index >= 0 && index < run.questionIds.length ? { ...run, current: index } : run;
}

/** The exam ends early once the mistakes exceed the allowance, as in the service centre. */
export function hasTooManyMistakes(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
): boolean {
  return wrongAnswers(run, questions) > EXAM_MAX_MISTAKES;
}

export type ExamOutcome = 'too-many-mistakes' | 'all-answered';

/** What ends the run as soon as the learner moves on: too many mistakes, then all answers given. */
export function examOutcome(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
): ExamOutcome | undefined {
  if (hasTooManyMistakes(run, questions)) return 'too-many-mistakes';
  return unansweredCount(run) === 0 ? 'all-answered' : undefined;
}

/** The stored attempt: unanswered questions count as mistakes; a timeout always fails. */
export function finishExam(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
  now: Date,
  timedOut: boolean,
): ExamAttempt {
  const mistakes = wrongAnswers(run, questions) + unansweredCount(run);
  const tooMany = mistakes > EXAM_MAX_MISTAKES;
  return {
    startedAt: run.startedAt,
    finishedAt: now.toISOString(),
    questionIds: run.questionIds,
    answers: run.answers,
    mistakes,
    passed: !timedOut && !tooMany,
    reason: timedOut ? 'timeout' : tooMany ? 'too-many-mistakes' : 'finished',
  };
}

/** Stable id of a stored attempt, used in its result URL. */
export function attemptId(attempt: Pick<ExamAttempt, 'startedAt'>): string {
  return String(Date.parse(attempt.startedAt));
}
