import { render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { RulePoint } from '../../content/schema';
import { RulePointView } from './RulePointView';

const point: RulePoint = {
  id: '9.99',
  text: 'Автобус рухається по дорозі. Інший автобус стоїть.',
  items: [{ label: 'а', text: 'Пішохід переходить дорогу, а автобус чекає.' }],
  note: 'Пішохід завжди уважний.',
};

function termTriggers(name: string) {
  return screen.queryAllByRole('button', { name });
}

describe('RulePointView', () => {
  it('underlines each glossary term once per point under StrictMode', () => {
    render(
      <StrictMode>
        <MemoryRouter>
          <RulePointView point={point} highlighted={false} />
        </MemoryRouter>
      </StrictMode>,
    );

    expect(termTriggers('Автобус')).toHaveLength(1);
    expect(termTriggers('автобус')).toHaveLength(0);
    expect(termTriggers('Пішохід')).toHaveLength(1);
    expect(screen.getByText('Пішохід завжди уважний.')).toBeInTheDocument();
  });
});
