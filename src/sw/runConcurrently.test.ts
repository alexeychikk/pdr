import { describe, expect, it } from 'vitest';
import { runConcurrently } from './runConcurrently';

function deferredTasks(count: number) {
  const log = { running: 0, maxRunning: 0, started: [] as number[] };
  const resolvers: (() => void)[] = [];
  const tasks = Array.from({ length: count }, (_, index) => async () => {
    log.started.push(index);
    log.running += 1;
    log.maxRunning = Math.max(log.maxRunning, log.running);
    await new Promise<void>((resolve) => resolvers.push(resolve));
    log.running -= 1;
  });
  const settleAll = async () => {
    while (log.started.length < count || log.running > 0) {
      resolvers.splice(0).forEach((resolve) => {
        resolve();
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  };
  return { log, tasks, settleAll };
}

describe('runConcurrently', () => {
  it('keeps up to the limit of tasks in flight at once', async () => {
    const { log, tasks, settleAll } = deferredTasks(20);
    const done = runConcurrently(tasks, 6);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(log.running).toBe(6);
    await settleAll();
    await done;
    expect(log.maxRunning).toBe(6);
    expect(log.started).toHaveLength(20);
    expect(new Set(log.started).size).toBe(20);
  });

  it('runs every task when there are fewer tasks than the limit', async () => {
    const calls: number[] = [];
    await runConcurrently(
      [1, 2].map((value) => async () => {
        await Promise.resolve();
        calls.push(value);
      }),
      8,
    );
    expect(calls.sort()).toEqual([1, 2]);
    await expect(runConcurrently([], 8)).resolves.toBeUndefined();
  });

  it('rejects with the first failure and starts no further tasks', async () => {
    const started: number[] = [];
    const tasks = Array.from({ length: 10 }, (_, index) => async () => {
      started.push(index);
      await Promise.resolve();
      if (index === 1) throw new Error('offline');
    });
    await expect(runConcurrently(tasks, 2)).rejects.toThrow('offline');
    expect(started.length).toBeLessThan(10);
  });
});
