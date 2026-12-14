import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteErrorPage } from '../../pages/RouteErrorPage';
import { createEmptyProgress } from '../../progress/schema';
import { useProgressStore } from '../../progress/store';
import { markOnboardingSeen } from '../onboarding/onboarding';
import { CourseMapPage, loader } from './CourseMapPage';

vi.mock('./courseData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./courseData')>()),
  loadCourseData: () => Promise.reject(new Error('Failed to fetch dynamically imported module')),
}));

beforeEach(() => {
  localStorage.clear();
  markOnboardingSeen();
  useProgressStore.setState({ progress: createEmptyProgress() });
});

describe('CourseMapPage', () => {
  it('shows the route error page when the dashboard data fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const router = createMemoryRouter([
      { path: '/', Component: CourseMapPage, loader, errorElement: <RouteErrorPage /> },
    ]);
    render(<RouterProvider router={router} />);
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Не вдалося завантажити сторінку' },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
  });
});
