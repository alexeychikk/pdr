import { createEmptyCard, fsrs, Rating, State, type Card, type Grade } from 'ts-fsrs';
import { localDayKey } from './exportImport';
import type { Progress, SrsState } from './schema';
import { touch, withDaily } from './updates';

/** Spaced repetition (ADR 0003): FSRS with retention 0.9 and fuzz; failures relearn within the day. */
const scheduler = fsrs({
  request_retention: 0.9,
  enable_fuzz: true,
  enable_short_term: true,
  learning_steps: ['10m'],
  relearning_steps: ['10m'],
});

export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

const RATING: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const DAY_MS = 24 * 60 * 60 * 1000;
const STATES = [State.New, State.Learning, State.Review, State.Relearning] as const;

function toCard(state: SrsState | undefined, now: Date): Card {
  if (!state) return createEmptyCard(now);
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- still required by the ts-fsrs 5 Card type
    elapsed_days: state.elapsedDays,
    scheduled_days: state.scheduledDays,
    learning_steps: state.learningSteps,
    reps: state.reps,
    lapses: state.lapses,
    state: STATES[state.state] ?? State.New,
    ...(state.lastReview ? { last_review: new Date(state.lastReview) } : {}),
  };
}

function fromCard(card: Card, previous: SrsState | undefined, now: Date): SrsState {
  const lastReview = previous?.lastReview;
  const elapsedDays = lastReview
    ? Math.max(0, Math.floor((now.getTime() - new Date(lastReview).getTime()) / DAY_MS))
    : 0;
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: now.toISOString(),
  };
}

/** Memory state after answering an item with `grade` at `now`. */
export function nextSrsState(state: SrsState | undefined, grade: ReviewGrade, now: Date): SrsState {
  return fromCard(scheduler.next(toCard(state, now), now, RATING[grade]).card, state, now);
}

/** Time until the item would be due again after `grade`, in milliseconds. */
export function previewInterval(
  state: SrsState | undefined,
  grade: ReviewGrade,
  now: Date,
): number {
  const card = scheduler.next(toCard(state, now), now, RATING[grade]).card;
  return card.due.getTime() - now.getTime();
}

/** End of the local calendar day of `now`: everything due before it is due "today". */
export function endOfDay(now: Date): Date {
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return end;
}

export function isDueToday(state: SrsState, now: Date): boolean {
  return new Date(state.due).getTime() <= endOfDay(now).getTime();
}

/** An item counts as learned once it reached the review state with a few successful repetitions. */
export function isLearned(state: SrsState | undefined): boolean {
  return (
    state !== undefined && STATES[state.state] === State.Review && state.reps - state.lapses >= 2
  );
}

/** How many new items may still be introduced today. */
export function newItemsLeftToday(progress: Progress, now: Date): number {
  const introduced = progress.daily[localDayKey(now)]?.newItems ?? 0;
  return Math.max(0, progress.settings.newCardsPerDay - introduced);
}

/**
 * Records a self-rated flashcard review: schedules the item, counts the review (and a newly
 * introduced item) in today's activity. XP is awarded by the caller.
 */
export function reviewItem(
  progress: Progress,
  key: string,
  grade: ReviewGrade,
  now: Date,
): Progress {
  const previous = progress.srs[key];
  const srs = { ...progress.srs, [key]: nextSrsState(previous, grade, now) };
  const daily = withDaily(progress, now, (day) => ({
    ...day,
    reviews: day.reviews + 1,
    ...(previous ? {} : { newItems: (day.newItems ?? 0) + 1 }),
  }));
  return touch({ ...progress, srs, daily }, now);
}

/** Schedules an item answered in a quiz or trainer: wrong → again, correct → good. */
export function scheduleAnswer(
  progress: Progress,
  key: string,
  correct: boolean,
  now: Date,
): Progress {
  const srs = {
    ...progress.srs,
    [key]: nextSrsState(progress.srs[key], correct ? 'good' : 'again', now),
  };
  return touch({ ...progress, srs }, now);
}

/** Puts an item into the schedule as due now (the learner asked to review it). */
export function addToReview(progress: Progress, key: string, now: Date): Progress {
  if (progress.srs[key]) return progress;
  const card = createEmptyCard(now);
  const unreviewed: SrsState = {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: 0,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
  };
  return touch({ ...progress, srs: { ...progress.srs, [key]: unreviewed } }, now);
}
