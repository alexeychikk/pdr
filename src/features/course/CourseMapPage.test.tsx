import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteErrorPage } from '../../pages/RouteErrorPage';
import { createEmptyProgress } from '../../progress/schema';
import { useProgressStore } from '../../progress/store';
import { markOnboardingSeen, welcomeRedirect } from '../onboarding/onboarding';
import { CourseMapPage } from './CourseMapPage';

vi.mock('../../content/load', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../content/load')>()),
  loadModuleContent: () =>
    Promise.reject(new Error('Module content must not load on the home page')),
}));

beforeEach(() => {
  localStorage.clear();
  markOnboardingSeen();
  useProgressStore.setState({ progress: createEmptyProgress() });
});

describe('CourseMapPage', () => {
  it('renders the dashboard without loading the module content', async () => {
    const router = createMemoryRouter([
      {
        path: '/',
        Component: CourseMapPage,
        loader: welcomeRedirect,
        errorElement: <RouteErrorPage />,
      },
    ]);
    render(<RouterProvider router={router} />);
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Повторення на сьогодні' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeInTheDocument();
    expect(screen.queryByText('Не вдалося завантажити сторінку')).not.toBeInTheDocument();
  });
});
