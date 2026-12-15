import { useEffect, useState } from 'react';
import { localDayKey } from '../../progress/exportImport';

/** Milliseconds from `now` until the next local midnight. */
export function msUntilNextDay(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
}

/**
 * The current time, refreshed when the local day changes — at midnight while the page stays
 * open, or when it becomes visible again on a later day.
 */
export function useToday(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setNow(new Date());
      },
      msUntilNextDay(now) + 1000,
    );
    const refreshOnNewDay = () => {
      const current = new Date();
      if (localDayKey(current) !== localDayKey(now)) setNow(current);
    };
    document.addEventListener('visibilitychange', refreshOnNewDay);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshOnNewDay);
    };
  }, [now]);
  return now;
}
