import { useCallback, useState } from 'react';
import { useProgressStore } from '../../progress/store';
import { recordDrill } from './trainerUpdates';

export const ROUNDS_PER_SESSION = 10;

/** Runs a fixed series of quiz rounds and records every answer in the progress. */
export function useDrillSession<T>(createRounds: () => T[]) {
  const [rounds, setRounds] = useState(createRounds);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<boolean | undefined>(undefined);
  const [correctCount, setCorrectCount] = useState(0);

  const answer = useCallback(
    (ref: string, correct: boolean) => {
      if (result !== undefined) return;
      useProgressStore
        .getState()
        .update((progress, now) => recordDrill(progress, ref, correct, now));
      setResult(correct);
      if (correct) setCorrectCount((count) => count + 1);
    },
    [result],
  );
  const next = useCallback(() => {
    setIndex((current) => current + 1);
    setResult(undefined);
  }, []);
  const restart = useCallback(() => {
    setRounds(createRounds());
    setIndex(0);
    setResult(undefined);
    setCorrectCount(0);
  }, [createRounds]);

  return {
    round: rounds[index],
    index,
    total: rounds.length,
    result,
    correctCount,
    finished: index >= rounds.length,
    answer,
    next,
    restart,
  };
}
