import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RuleRefButton } from './RuleRefButton';

async function openPoint(pointId: string) {
  render(
    <MemoryRouter>
      <RuleRefButton pointId={pointId} />
    </MemoryRouter>,
  );
  await userEvent.click(
    screen.getByRole('button', { name: new RegExp(pointId.replaceAll('.', '\\.')) }),
  );
  const dialog = screen.getByRole('dialog', { name: `Пункт ${pointId}` });
  await within(dialog).findByText(/^Інші елементи|^У темну пору/);
  return dialog;
}

describe('RuleRefButton', () => {
  it('shows the note of a sub-item right after that sub-item', async () => {
    const dialog = await openPoint('31.4.7');
    const item = within(dialog)
      .getByText(/^встановлено на скло додаткові предмети/)
      .closest('li');
    expect(item).not.toBeNull();
    const note = within(item as HTMLElement).getByRole('complementary');
    expect(within(note).getByText('Примітка')).toBeInTheDocument();
    expect(note).toHaveTextContent(/прозорі кольорові плівки/);
  });

  it('shows the note of the point after its sub-items', async () => {
    const dialog = await openPoint('19.1');
    const note = within(dialog).getByRole('complementary');
    expect(within(note).getByText('Примітка')).toBeInTheDocument();
    expect(note).toHaveTextContent(/протитуманні фари/);
    const list = within(dialog).getByRole('list');
    expect(list.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(list).not.toContainElement(note);
  });
});
