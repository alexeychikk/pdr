/** Share of the module test needed to complete a module after its lessons. */
export const TEST_PASS_SCORE = 0.8;
/** Share of the module test that completes a module without its lessons (test-out). */
export const TEST_OUT_SCORE = 0.9;

/** Whether a module-test score completes the module under the learning model (ADR 0003). */
export function passesModuleTest(score: number, allLessonsCompleted: boolean): boolean {
  return score >= TEST_OUT_SCORE || (allLessonsCompleted && score >= TEST_PASS_SCORE);
}

/** Fewest correct answers out of `total` that complete the module. */
export function correctAnswersToPass(total: number, allLessonsCompleted: boolean): number {
  let correct = 0;
  while (correct < total && !passesModuleTest(correct / total, allLessonsCompleted)) correct += 1;
  return correct;
}
