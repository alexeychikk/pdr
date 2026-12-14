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

export interface ExamModuleQuestions {
  moduleId: string;
  examQuestions: readonly string[];
}

/** Exam-eligible question ids of the completed modules, or of the whole course. */
export function examPool(
  modules: Iterable<ExamModuleQuestions>,
  scope: ExamScope,
  completedModules: ReadonlySet<string>,
): string[] {
  return [...modules]
    .filter(({ moduleId }) => scope === 'all' || completedModules.has(moduleId))
    .flatMap(({ examQuestions }) => examQuestions);
}

/** Topic of a learning item: the module id its id starts with (`<moduleId>.<slug>`). */
function topicOf(questionId: string): string {
  return questionId.slice(0, questionId.indexOf('.'));
}

/**
 * Draws the exam questions without repeats and spread over the topics, as in the service
 * centre: topics take turns in a random order, each giving a random question of its own.
 */
export function pickExamQuestions(
  pool: readonly string[],
  random: () => number = Math.random,
): string[] {
  const byTopic = new Map<string, string[]>();
  for (const id of new Set(pool)) {
    byTopic.set(topicOf(id), [...(byTopic.get(topicOf(id)) ?? []), id]);
  }
  const queues = shuffled([...byTopic.values()], random).map((ids) => shuffled(ids, random));
  const picked: string[] = [];
  for (let round = 0; picked.length < EXAM_QUESTION_COUNT; round += 1) {
    const drawn = queues.flatMap((queue) => queue[round] ?? []);
    if (drawn.length === 0) break;
    picked.push(...drawn.slice(0, EXAM_QUESTION_COUNT - picked.length));
  }
  return shuffled(picked, random);
}

export function startExam(
  pool: readonly string[],
  now: Date,
  practice: boolean,
  random: () => number = Math.random,
): ExamRun {
  return {
    startedAt: now.toISOString(),
    questionIds: pickExamQuestions(pool, random),
    answers: {},
    skipped: [],
    current: 0,
    practice,
  };
}

function deadline(run: Pick<ExamRun, 'startedAt'>): number {
  return Date.parse(run.startedAt) + EXAM_DURATION_MS;
}

export function remainingMs(run: ExamRun, now: Date): number {
  return Math.max(0, deadline(run) - now.getTime());
}

/** Time is up while questions are still open; a fully answered run is never lost to the clock. */
export function isTimedOut(run: ExamRun, now: Date): boolean {
  return remainingMs(run, now) <= 0 && unansweredCount(run) > 0;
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

function finishReason(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
  timedOut: boolean,
  mistakes: number,
): ExamAttempt['reason'] {
  if (hasTooManyMistakes(run, questions)) return 'too-many-mistakes';
  if (timedOut) return 'timeout';
  return mistakes > EXAM_MAX_MISTAKES ? 'too-many-mistakes' : 'finished';
}

/**
 * The stored attempt: unanswered questions count as mistakes; time running out with open
 * questions fails it. It never lasts longer than the exam, however late the result is opened.
 */
export function finishExam(
  run: ExamRun,
  questions: ReadonlyMap<string, Question>,
  now: Date,
  timedOut: boolean,
): ExamAttempt {
  const mistakes = wrongAnswers(run, questions) + unansweredCount(run);
  const timeout = timedOut && unansweredCount(run) > 0;
  const reason = finishReason(run, questions, timeout, mistakes);
  return {
    startedAt: run.startedAt,
    finishedAt: new Date(Math.min(now.getTime(), deadline(run))).toISOString(),
    questionIds: run.questionIds,
    answers: run.answers,
    mistakes,
    passed: reason === 'finished',
    reason,
  };
}

/** Stable id of a stored attempt, used in its result URL. */
export function attemptId(attempt: Pick<ExamAttempt, 'startedAt'>): string {
  return String(Date.parse(attempt.startedAt));
}
