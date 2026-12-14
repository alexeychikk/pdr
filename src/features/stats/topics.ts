import type { Progress } from '../../progress/schema';

export type TopicKind = 'module' | 'signs';

export interface TopicSource {
  id: string;
  kind: TopicKind;
  title: string;
  /** Question ids or catalog refs whose answer statistics make up the topic. */
  keys: readonly string[];
}

export interface TopicAccuracy {
  id: string;
  kind: TopicKind;
  title: string;
  attempts: number;
  correct: number;
  /** 0..1, undefined without attempts. */
  accuracy?: number;
}

/** Topics with fewer answers are not judged weak (design §4.4). */
export const WEAK_TOPIC_MIN_ATTEMPTS = 5;

export function topicAccuracies(
  topics: readonly TopicSource[],
  questions: Progress['questions'],
): TopicAccuracy[] {
  return topics.map(({ id, kind, title, keys }) => {
    let attempts = 0;
    let correct = 0;
    for (const key of keys) {
      attempts += questions[key]?.attempts ?? 0;
      correct += questions[key]?.correct ?? 0;
    }
    return {
      id,
      kind,
      title,
      attempts,
      correct,
      ...(attempts > 0 ? { accuracy: correct / attempts } : {}),
    };
  });
}

/**
 * Topics with real mistakes, weakest first: at least `WEAK_TOPIC_MIN_ATTEMPTS` answers and at
 * least one wrong answer, ordered by accuracy, then by more answers.
 */
export function weakTopics(topics: readonly TopicAccuracy[], limit = 3): TopicAccuracy[] {
  return topics
    .filter((topic) => topic.attempts >= WEAK_TOPIC_MIN_ATTEMPTS && topic.correct < topic.attempts)
    .sort((a, b) => a.correct / a.attempts - b.correct / b.attempts || b.attempts - a.attempts)
    .slice(0, limit);
}

export type AccuracyLevel = 'low' | 'medium' | 'high';

/** Colour band of an accuracy: < 60 % low, 60–79 % medium, else high. */
export function accuracyLevel(accuracy: number): AccuracyLevel {
  if (accuracy < 0.6) return 'low';
  if (accuracy < 0.8) return 'medium';
  return 'high';
}
