import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadAllModuleContent, loadAllSections } from '../content/load';
import { markOnboardingSeen, ONBOARDING_SEEN_KEY } from '../features/onboarding/onboarding';
import { useCelebrations } from '../features/stats/celebrations';
import { createEmptyProgress } from '../progress/schema';
import { flushProgress, useProgressStore } from '../progress/store';
import { writeDeviceValue } from './deviceStorage';
import { createRoutes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(createRoutes(), { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const TIMEOUT = { timeout: 5000 };
const WARM_UP_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 15_000;

async function loadLazyRoutes(routeObjects: RouteObject[]): Promise<void> {
  await Promise.all(
    routeObjects.map(async (route) => {
      const { lazy } = route;
      if (typeof lazy === 'function') await lazy();
      else if (lazy) await Promise.all(Object.values(lazy).map((load: () => unknown) => load()));
      await loadLazyRoutes(route.children ?? []);
    }),
  );
}

beforeAll(async () => {
  await Promise.all([loadLazyRoutes(createRoutes()), loadAllSections(), loadAllModuleContent()]);
}, WARM_UP_TIMEOUT_MS);

beforeEach(() => {
  localStorage.clear();
  markOnboardingSeen();
  useProgressStore.setState({ progress: createEmptyProgress() });
  useCelebrations.setState({ pending: [] });
});

describe('routes', { timeout: TEST_TIMEOUT_MS }, () => {
  it('shows the course map with module states at the root', async () => {
    renderAt('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Загальні положення і терміни' })).toHaveAttribute(
      'href',
      '/modules/basics',
    );
    const items = within(screen.getByRole('list', { name: 'Модулі курсу' })).getAllByRole(
      'listitem',
    );
    expect(within(items[0] as HTMLElement).getByText('Доступно')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText('Заблоковано')).toBeInTheDocument();
  });

  it('unlocks the next module once the first one is completed', async () => {
    useProgressStore.getState().completeModule('basics');
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT);
    const items = within(screen.getByRole('list', { name: 'Модулі курсу' })).getAllByRole(
      'listitem',
    );
    expect(within(items[0] as HTMLElement).getByText('Завершено')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText('Доступно')).toBeInTheDocument();
  });

  it('welcomes a first-time learner once and saves the chosen daily goal', async () => {
    const user = userEvent.setup();
    writeDeviceValue(ONBOARDING_SEEN_KEY, null);
    const router = renderAt('/');
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Вивчайте ПДР крок за кроком' },
        TIMEOUT,
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/welcome');
    const goals = screen.getByRole('group', { name: 'Скільки часу на день?' });
    expect(within(goals).getByRole('radio', { name: /Звичайно/ })).toBeChecked();
    await user.click(within(goals).getByRole('radio', { name: /Серйозно/ }));
    expect(useProgressStore.getState().progress.settings.dailyGoalXp).toBe(100);
    expect(screen.getByRole('link', { name: 'Почати перший урок' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/modules\/basics\/lessons\//) as string,
    );

    await user.click(screen.getByRole('link', { name: 'Спершу роздивлюся' }));
    await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT);
    expect(
      await screen.findByRole('img', { name: 'Щоденна мета: 0 з 100 XP' }, TIMEOUT),
    ).toBeInTheDocument();
    await act(() => router.navigate('/'));
    expect(router.state.location.pathname).toBe('/');
  });

  it('never welcomes a learner who already has progress', async () => {
    writeDeviceValue(ONBOARDING_SEEN_KEY, null);
    useProgressStore.getState().toggleBookmark('p:10.1');
    const router = renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT);
    expect(router.state.location.pathname).toBe('/');
  });

  it('leads from the dashboard to the next lesson and shows the daily goal', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT);
    const next = await screen.findByRole('region', { name: 'Продовжити' }, TIMEOUT);
    expect(within(next).getByRole('link', { name: /Почати/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/modules\/basics\/lessons\//) as string,
    );
    expect(screen.getByRole('img', { name: 'Щоденна мета: 0 з 50 XP' })).toBeInTheDocument();
  });

  it('celebrates an unlocked achievement once and lists it on the achievements page', async () => {
    const router = renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Карта курсу' }, TIMEOUT);
    act(() => {
      useProgressStore.getState().completeLesson('basics.why-rules', 'basics');
    });
    const dialog = await screen.findByRole('dialog', { name: 'Нове досягнення!' }, TIMEOUT);
    expect(within(dialog).getByText('Перший урок')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Чудово' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const unlockedAt = useProgressStore.getState().progress.achievements['first-lesson'];
    expect(unlockedAt).toBeDefined();

    await act(() => router.navigate('/achievements'));
    await screen.findByRole('heading', { level: 1, name: 'Досягнення' }, TIMEOUT);
    expect(screen.getByText('Отримано 1 з 14')).toBeInTheDocument();
    expect(useProgressStore.getState().progress.achievements['first-lesson']).toBe(unlockedAt);
  });

  it('shows statistics with accuracy per module and sign group', async () => {
    useProgressStore.getState().recordAnswer('basics.missing', false);
    renderAt('/stats');
    await screen.findByRole('heading', { level: 1, name: 'Статистика' }, TIMEOUT);
    expect(screen.getByRole('table', { name: 'Точність за модулями' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('table', { name: 'Точність за групами знаків' })).getByRole('link', {
        name: 'Потренувати: Знаки пріоритету',
      }),
    ).toHaveAttribute('href', '/trainers/signs-meaning?group=2');
  });

  it('shows a module page with its lessons', async () => {
    renderAt('/modules/basics');
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Загальні положення і терміни' },
        TIMEOUT,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Уроки' })).toBeInTheDocument();
  });

  it('renders a rules section with glossary popovers and bookmarks', async () => {
    const user = userEvent.setup();
    renderAt('/rules/10');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^10\. Початок руху/ }, TIMEOUT),
    ).toBeInTheDocument();
    const point = screen.getByRole('article', { name: '10.1' });
    const term = within(point).getAllByRole('button', { expanded: false })[0];
    if (!term) throw new Error('No glossary term in 10.1');
    await user.click(term);
    expect(await screen.findByRole('dialog', { name: /^Термін/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(within(point).getByRole('button', { name: 'Закладка на п. 10.1' }));
    expect(useProgressStore.getState().progress.bookmarks).toEqual(['p:10.1']);
    act(() => {
      flushProgress();
    });
    expect(localStorage.getItem('pdr.progress')).toContain('p:10.1');
  });

  it('marks a section as read', async () => {
    const user = userEvent.setup();
    renderAt('/rules/2');
    await user.click(
      await screen.findByRole('button', { name: 'Позначити розділ прочитаним' }, TIMEOUT),
    );
    expect(useProgressStore.getState().progress.readSections['2']).toBeDefined();
  });

  it('finds rules by search with highlighted matches', async () => {
    renderAt('/search?q=перестроювання');
    expect(
      await screen.findByRole('heading', { name: /Пункти правил/ }, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.getAllByText((_, element) => element?.tagName === 'MARK').length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole('link', { name: /п\. 10\.3/ })).toHaveAttribute(
      'href',
      '/rules/10#p10.3',
    );
  });

  it('opens sources and licenses from settings with every attributed sign', async () => {
    const user = userEvent.setup();
    const router = renderAt('/settings');
    await user.click(await screen.findByRole('link', { name: 'Джерела та ліцензії' }, TIMEOUT));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Джерела та ліцензії' }, TIMEOUT),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/sources');
    const rows = within(screen.getByRole('table', { name: 'Файли з атрибуцією' }))
      .getAllByRole('row')
      .slice(1);
    expect(rows).toHaveLength(20);
    const row = rows.find((element) => within(element).queryByRole('link', { name: /^1\.4\.1/ }));
    if (!row) throw new Error('no row for sign 1.4.1');
    expect(within(row).getByText('WWBM')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: /UA road sign 1\.4\.1\.svg/ })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:UA_road_sign_1.4.1.svg',
    );
    expect(within(row).getByRole('link', { name: /CC BY-SA 4\.0/ })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/4.0/deed.uk',
    );
  });

  it('shows a not-found page for unknown paths', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeInTheDocument();
  });

  it('shows a not-found page for unknown sections', async () => {
    renderAt('/rules/99');
    expect(
      await screen.findByRole('heading', { name: 'Сторінку не знайдено' }, TIMEOUT),
    ).toBeInTheDocument();
  });
});
