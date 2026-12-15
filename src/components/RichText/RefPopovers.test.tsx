import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { glossary } from '../../content/glossary';
import { GlossaryTermRef } from './RefPopovers';

function openTerm(termId: string) {
  render(
    <MemoryRouter>
      <GlossaryTermRef termId={termId} label="термін" />
    </MemoryRouter>,
  );
  return userEvent.click(screen.getByRole('button', { name: 'термін' }));
}

describe('GlossaryTermRef', () => {
  it('shows the term image from Wikimedia Commons in the popover', async () => {
    const term = glossary.terms.find((candidate) => candidate.image);
    if (!term?.image) throw new Error('The glossary has no illustrated term');
    await openTerm(term.id);

    const dialog = screen.getByRole('dialog', { name: `Термін «${term.term}»` });
    const image = within(dialog).getByRole('img', { name: term.image.alt });
    expect(image.getAttribute('src')).toMatch(
      /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//,
    );
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('shows only the definition for a term without an image', async () => {
    const term = glossary.terms.find((candidate) => !candidate.image);
    if (!term) throw new Error('Every glossary term is illustrated');
    await openTerm(term.id);

    const dialog = screen.getByRole('dialog', { name: `Термін «${term.term}»` });
    expect(within(dialog).queryByRole('img')).toBeNull();
  });
});
