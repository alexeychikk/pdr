import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './routes';

function renderAt(path: string) {
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
}

describe('routes', () => {
  it('shows the course map at the root', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: 'Карта курсу' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Загальні положення і терміни' })).toHaveAttribute(
      'href',
      '/modules/basics',
    );
  });

  it('shows a not-found page for unknown paths', () => {
    renderAt('/nope');
    expect(screen.getByRole('heading', { name: 'Сторінку не знайдено' })).toBeInTheDocument();
  });
});
