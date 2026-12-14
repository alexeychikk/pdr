import { isLearned } from '../../progress/srs';
import type { Progress } from '../../progress/schema';
import { touch } from '../../progress/updates';
import { longestStreak } from './streak';

export interface AchievementContext {
  /** Every course module id, in course order. */
  moduleIds: readonly string[];
  /** Catalog refs (`sign:2.1`) of every sign group. */
  signGroups: readonly { id: string; title: string; refs: readonly string[] }[];
}

export interface AchievementProgress {
  current: number;
  target: number;
}

export interface Achievement {
  /** Permanent id: progress stores unlocks under it. */
  id: string;
  title: string;
  description: string;
  /** Badge symbol. */
  badge: string;
  measure: (progress: Progress, context: AchievementContext) => AchievementProgress;
}

function completedModules(progress: Progress, context: AchievementContext): number {
  return context.moduleIds.filter((id) => progress.modules[id]?.completedAt !== undefined).length;
}

function sumDaily(progress: Progress, field: 'reviews' | 'correct'): number {
  return Object.values(progress.daily).reduce((sum, day) => sum + day[field], 0);
}

function learnedCount(progress: Progress, refs: readonly string[]): number {
  return refs.filter((ref) => isLearned(progress.srs[ref])).length;
}

const flag = (value: boolean): AchievementProgress => ({ current: value ? 1 : 0, target: 1 });

function streakAchievement(days: number, badge: string): Achievement {
  return {
    id: `streak-${String(days)}`,
    title: `Серія ${String(days)} днів`,
    description: `Займайтеся ${String(days)} днів поспіль`,
    badge,
    measure: (progress) => ({
      current: Math.min(longestStreak(progress.daily), days),
      target: days,
    }),
  };
}

/** Every achievement in display order (design §12). */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-lesson',
    title: 'Перший урок',
    description: 'Завершіть перший урок',
    badge: '📘',
    measure: (progress) => flag(Object.keys(progress.lessons).length > 0),
  },
  {
    id: 'first-module',
    title: 'Перший модуль',
    description: 'Завершіть перший модуль курсу',
    badge: '🎓',
    measure: (progress, context) => flag(completedModules(progress, context) > 0),
  },
  {
    id: 'half-course',
    title: 'Півкурсу',
    description: 'Завершіть половину модулів курсу',
    badge: '🛣️',
    measure: (progress, context) => {
      const target = Math.ceil(context.moduleIds.length / 2);
      return { current: Math.min(completedModules(progress, context), target), target };
    },
  },
  {
    id: 'course-complete',
    title: 'Курс пройдено',
    description: 'Завершіть усі модулі курсу',
    badge: '🏁',
    measure: (progress, context) => ({
      current: completedModules(progress, context),
      target: context.moduleIds.length,
    }),
  },
  streakAchievement(3, '🔥'),
  streakAchievement(7, '📅'),
  streakAchievement(30, '🏆'),
  {
    id: 'reviews-100',
    title: '100 повторень',
    description: 'Повторіть 100 флеш-карток',
    badge: '🃏',
    measure: (progress) => ({ current: Math.min(sumDaily(progress, 'reviews'), 100), target: 100 }),
  },
  {
    id: 'correct-100',
    title: 'Сотня правильних',
    description: 'Дайте 100 правильних відповідей',
    badge: '✅',
    measure: (progress) => ({ current: Math.min(sumDaily(progress, 'correct'), 100), target: 100 }),
  },
  {
    id: 'sign-group',
    title: 'Знавець групи',
    description: 'Засвойте всі знаки однієї групи',
    badge: '🔺',
    measure: (progress, context) => {
      let best: AchievementProgress | undefined;
      for (const group of context.signGroups) {
        if (group.refs.length === 0) continue;
        const candidate = {
          current: learnedCount(progress, group.refs),
          target: group.refs.length,
        };
        if (!best || candidate.current / candidate.target > best.current / best.target) {
          best = candidate;
        }
      }
      return best ?? { current: 0, target: 1 };
    },
  },
  {
    id: 'all-signs',
    title: 'Знавець знаків',
    description: 'Засвойте всі дорожні знаки',
    badge: '🚸',
    measure: (progress, context) => {
      const refs = context.signGroups.flatMap((group) => group.refs);
      return { current: learnedCount(progress, refs), target: Math.max(1, refs.length) };
    },
  },
  {
    id: 'perfect-test',
    title: 'Без жодної помилки',
    description: 'Складіть тест модуля на 100 %',
    badge: '💯',
    measure: (progress) =>
      flag(Object.values(progress.modules).some((module) => module.bestTestScore === 1)),
  },
  {
    id: 'exam-passed',
    title: 'Готовий до іспиту',
    description: 'Складіть іспит-симуляцію',
    badge: '🚗',
    measure: (progress) => flag(progress.exams.some((exam) => exam.passed)),
  },
  {
    id: 'exam-perfect',
    title: 'Ідеальний іспит',
    description: 'Складіть іспит без жодної помилки',
    badge: '🌟',
    measure: (progress) => flag(progress.exams.some((exam) => exam.passed && exam.mistakes === 0)),
  },
];

export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((achievement) => achievement.id === id);
}

export function isReached({ current, target }: AchievementProgress): boolean {
  return current >= target;
}

/** Achievements whose condition holds now but which are not stored as unlocked yet. */
export function newlyUnlocked(progress: Progress, context: AchievementContext): string[] {
  return ACHIEVEMENTS.filter(
    (achievement) =>
      progress.achievements[achievement.id] === undefined &&
      isReached(achievement.measure(progress, context)),
  ).map((achievement) => achievement.id);
}

/** Stores the unlock time of the given achievements; already unlocked ones keep their time. */
export function unlockAchievements(
  progress: Progress,
  ids: readonly string[],
  now: Date,
): Progress {
  const fresh = ids.filter((id) => progress.achievements[id] === undefined);
  if (fresh.length === 0) return progress;
  const timestamp = now.toISOString();
  const achievements = { ...progress.achievements };
  for (const id of fresh) achievements[id] = timestamp;
  return touch({ ...progress, achievements }, now);
}

/** Unlocked achievements, most recent first. */
export function recentAchievements(progress: Pick<Progress, 'achievements'>): Achievement[] {
  return Object.entries(progress.achievements)
    .sort(([, a], [, b]) => b.localeCompare(a))
    .flatMap(([id]) => achievementById(id) ?? []);
}
