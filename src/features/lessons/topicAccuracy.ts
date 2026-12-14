import type { Progress } from '../../progress/schema';

/** Share of correct answers over all attempts at the given questions; undefined without attempts. */
export function topicAccuracy(
  questionIds: readonly string[],
  stats: Progress['questions'],
): number | undefined {
  let attempts = 0;
  let correct = 0;
  for (const id of questionIds) {
    attempts += stats[id]?.attempts ?? 0;
    correct += stats[id]?.correct ?? 0;
  }
  return attempts === 0 ? undefined : correct / attempts;
}
