import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RichText } from '../RichText/RichText';
import { ExternalLink } from './ContentLink';
import { NewTabLinksContext } from './linkTarget';

function renderText(newTab: boolean) {
  return render(
    <MemoryRouter>
      <NewTabLinksContext.Provider value={newTab}>
        <RichText text="Див. [пункт 10.3](p:10.3)." />
      </NewTabLinksContext.Provider>
    </MemoryRouter>,
  );
}

describe('content links', () => {
  it('stay in the tab outside focus mode', () => {
    renderText(false);
    const link = screen.getByRole('link', { name: 'пункт 10.3' });
    expect(link).not.toHaveAttribute('target');
  });

  it('open a new tab in focus mode and say so to screen readers', () => {
    renderText(true);
    const link = screen.getByRole('link', { name: 'пункт 10.3 (відкривається в новій вкладці)' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg')).not.toBeNull();
  });

  it('always open external sites in a new tab', () => {
    render(<ExternalLink href="https://example.org/">Джерело</ExternalLink>);
    const link = screen.getByRole('link', { name: 'Джерело (відкривається в новій вкладці)' });
    expect(link).toHaveAttribute('target', '_blank');
  });
});
