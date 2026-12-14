import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { questionSchema } from '../../content/schema';
import { CheckStep } from './CheckStep';

const single = questionSchema.parse({
  id: 'm.single',
  type: 'single',
  prompt: 'Яким боком дороги рухаються?',
  options: [
    { id: 'a', text: 'Лівим' },
    { id: 'b', text: 'Правим' },
  ],
  answer: 'b',
  explanation: 'Правосторонній рух.',
  refs: ['p:1.2'],
});

const order = questionSchema.parse({
  id: 'm.order',
  type: 'order',
  prompt: 'Розставте',
  items: [
    { id: 'a', text: 'Перший' },
    { id: 'b', text: 'Другий' },
  ],
  explanation: 'Так.',
  refs: ['p:1.1'],
});

function renderStep(question = single) {
  const onAnswered = vi.fn(() => 2);
  const onContinue = vi.fn();
  render(
    <MemoryRouter>
      <CheckStep question={question} onAnswered={onAnswered} onContinue={onContinue} />
    </MemoryRouter>,
  );
  return { onAnswered, onContinue };
}

describe('CheckStep', () => {
  it('checks the chosen option and explains a wrong answer', async () => {
    const user = userEvent.setup();
    const { onAnswered, onContinue } = renderStep();
    const check = screen.getByRole('button', { name: 'Перевірити' });
    expect(check).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /Лівим/ }));
    await user.click(check);
    expect(onAnswered).toHaveBeenCalledWith(false, 'a');
    expect(screen.getByRole('heading', { name: /Неправильно/ })).toHaveFocus();
    expect(screen.getByText('Правосторонній рух.')).toBeInTheDocument();
    expect(screen.getByText('Правильна відповідь')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /п\.\s1\.2/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Зрозуміло' }));
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it('answers with number keys and Enter', async () => {
    const user = userEvent.setup();
    const { onAnswered, onContinue } = renderStep();
    await user.keyboard('2');
    expect(screen.getByRole('radio', { name: /Правим/ })).toBeChecked();
    await user.keyboard('{Enter}');
    expect(onAnswered).toHaveBeenCalledWith(true, 'b');
    expect(screen.getByRole('heading', { name: /Правильно!/ })).toBeInTheDocument();
    expect(screen.getByText('+2 XP')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it('reorders items from the keyboard and announces the move', async () => {
    const user = userEvent.setup();
    const { onAnswered } = renderStep(order);
    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Другий');
    const handle = screen.getByRole('button', { name: /^Другий\. Позиція 1 з 2/ });
    handle.focus();
    await user.keyboard(' ');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByText(/Другий: перенесено на позицію 2 з 2/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Перший');
    await user.click(screen.getByRole('button', { name: 'Перевірити' }));
    expect(onAnswered).toHaveBeenCalledWith(true, ['a', 'b']);
  });
});
