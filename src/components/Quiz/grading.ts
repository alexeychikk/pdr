import type { Question } from '../../content/schema';

/**
 * A learner's answer as the renderers produce it and exam attempts store it: the option id
 * (`single`), option ids (`multiple`), `true`/`false` (`boolean`) or item ids in the chosen order
 * (`order`).
 */
export type Answer = string | string[] | boolean;

export function isAnswer(question: Question, value: unknown): value is Answer {
  switch (question.type) {
    case 'single':
      return typeof value === 'string' && question.options.some((option) => option.id === value);
    case 'multiple':
      return (
        Array.isArray(value) &&
        value.length > 0 &&
        value.every((id) => question.options.some((option) => option.id === id))
      );
    case 'boolean':
      return typeof value === 'boolean';
    case 'order':
      return (
        Array.isArray(value) &&
        value.length === question.items.length &&
        question.items.every((item) => value.includes(item.id))
      );
  }
}

export function isCorrect(question: Question, answer: unknown): boolean {
  if (!isAnswer(question, answer)) return false;
  switch (question.type) {
    case 'single':
    case 'boolean':
      return answer === question.answer;
    case 'multiple': {
      const chosen = answer as string[];
      return (
        chosen.length === question.answers.length &&
        question.answers.every((id) => chosen.includes(id))
      );
    }
    case 'order':
      return question.items.every((item, index) => (answer as string[])[index] === item.id);
  }
}

/** For a wrong `multiple` answer: how many correct options were chosen out of how many. */
export function partialHits(
  question: Question,
  answer: Answer | undefined,
): { hits: number; total: number } | undefined {
  if (question.type !== 'multiple' || !Array.isArray(answer)) return undefined;
  const hits = question.answers.filter((id) => answer.includes(id)).length;
  return { hits, total: question.answers.length };
}

/** Text of the correct answer for the feedback line «Правильна відповідь: …». */
export function correctAnswerText(question: Question): string {
  switch (question.type) {
    case 'single':
      return question.options.find((option) => option.id === question.answer)?.text ?? '';
    case 'multiple':
      return question.options
        .filter((option) => question.answers.includes(option.id))
        .map((option) => option.text)
        .join('; ');
    case 'boolean':
      return question.answer ? 'Так' : 'Ні';
    case 'order':
      return question.items.map((item, index) => `${String(index + 1)}. ${item.text}`).join(' → ');
  }
}

export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap] as T, result[index] as T];
  }
  return result;
}

/** Starting order of an `order` question: shuffled, never already correct. */
export function initialOrder(
  question: Extract<Question, { type: 'order' }>,
  random: () => number = Math.random,
): string[] {
  const ids = question.items.map((item) => item.id);
  const order = shuffled(ids, random);
  const solved = order.every((id, index) => id === ids[index]);
  return solved ? [...ids.slice(1), ...ids.slice(0, 1)] : order;
}

/** Answer a renderer starts with: an initial order for `order`, nothing for the others. */
export function initialAnswer(question: Question, random: () => number = Math.random) {
  return question.type === 'order' ? initialOrder(question, random) : undefined;
}

/** Ukrainian letter marker of the n-th option (А, Б, В, Г, Д, Е). */
export function optionLetter(index: number): string {
  return 'АБВГДЕЖЗ'.charAt(index);
}

/**
 * Answer after pressing number key `index` (0-based): picks that option (`single`), toggles it
 * (`multiple`) or answers Так/Ні (`boolean`, 1 = Так, 2 = Ні). `undefined` when the key does not apply.
 */
export function answerForKey(
  question: Question,
  current: Answer | undefined,
  index: number,
): Answer | undefined {
  switch (question.type) {
    case 'single':
      return question.options[index]?.id;
    case 'multiple': {
      const id = question.options[index]?.id;
      if (id === undefined) return undefined;
      const chosen = Array.isArray(current) ? current : [];
      return chosen.includes(id) ? chosen.filter((item) => item !== id) : [...chosen, id];
    }
    case 'boolean':
      return index === 0 ? true : index === 1 ? false : undefined;
    case 'order':
      return undefined;
  }
}

/** Rule points among content refs (`p:10.3` → `10.3`), in order, without duplicates. */
export function rulePointIds(refs: readonly string[]): string[] {
  return [...new Set(refs.filter((ref) => ref.startsWith('p:')).map((ref) => ref.slice(2)))];
}

/** The order after moving the item at `from` to position `to`. */
export function moveItem(order: readonly string[], from: number, to: number): string[] {
  const next = [...order];
  const [item] = next.splice(from, 1);
  if (item === undefined || to < 0 || to >= order.length) return [...order];
  next.splice(to, 0, item);
  return next;
}
