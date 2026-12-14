import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { createRoutes } from '../../app/routes';
import { createEmptyProgress } from '../../progress/schema';
import { isDueToday } from '../../progress/srs';
import { loadStoredProgress } from '../../progress/storage';
import { flushProgress, useProgressStore } from '../../progress/store';
import { GLOSSARY_DECK } from './reviewIndex';

const TIMEOUT = { timeout: 5000 };

beforeEach(() => {
  localStorage.clear();
  useProgressStore.setState({ progress: createEmptyProgress() });
  useProgressStore.getState().updateSettings({ newCardsPerDay: 2 });
});

describe('flashcard review session', () => {
  it('flips cards, records ratings and keeps them after a reload', async () => {
    const user = userEvent.setup();
    const router = createMemoryRouter(createRoutes(), {
      initialEntries: [`/review/session?deck=${GLOSSARY_DECK}`],
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByText('1/2', undefined, TIMEOUT)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Показати відповідь' }));
    await user.click(screen.getByRole('button', { name: '✕ Не знаю' }));
    expect(screen.getByText('2/3')).toBeInTheDocument();
    await user.keyboard(' ');
    await user.keyboard('2');
    await user.click(screen.getByRole('button', { name: 'Показати відповідь' }));
    await user.click(screen.getByRole('button', { name: '✓ Знаю' }));

    expect(
      await screen.findByRole('heading', { name: 'Повторення завершено ✓' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Знаю 2 · Не знаю 1/)).toBeInTheDocument();

    act(() => {
      flushProgress();
    });
    const stored = loadStoredProgress().progress;
    const keys = Object.keys(stored.srs);
    expect(keys).toHaveLength(2);
    const now = new Date();
    expect(keys.every((key) => key.startsWith('term:'))).toBe(true);
    const dueToday = keys.filter((key) => {
      const state = stored.srs[key];
      return state !== undefined && isDueToday(state, now);
    });
    expect(dueToday).toEqual([]);
    expect(Object.values(stored.daily)[0]?.reviews).toBe(3);
  });
});
