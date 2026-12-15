import { readdirSync, readFileSync } from 'node:fs';
import { expect, type Page } from './fixtures';

interface Option {
  id: string;
  text: string;
}

export type QuestionData =
  | { id: string; type: 'single'; options: Option[]; answer: string }
  | { id: string; type: 'multiple'; options: Option[]; answers: string[] }
  | { id: string; type: 'boolean'; answer: boolean }
  | { id: string; type: 'order'; items: Option[] };

type QuestionContent = QuestionData & {
  prompt: string;
  media?: unknown;
  situation?: unknown;
  exam?: boolean;
};

const modulesDir = new URL('../src/content/data/course/modules/', import.meta.url);

const questionContent: readonly QuestionContent[] = readdirSync(modulesDir)
  .filter((file) => file.endsWith('.json'))
  .flatMap((file) => {
    const content = JSON.parse(readFileSync(new URL(file, modulesDir), 'utf8')) as {
      questions: QuestionContent[];
    };
    return content.questions;
  });

/** Every question of the course content by id. */
export const questionData: ReadonlyMap<string, QuestionData> = new Map(
  questionContent.map((question) => [question.id, question] as const),
);

/** Exam questions, the shortest on screen first: true/false without media, by prompt length. */
export const examQuestionsShortestFirst: readonly string[] = questionContent
  .filter((question) => question.exam !== false)
  .map((question) => ({
    id: question.id,
    rank:
      question.type === 'boolean' && !question.media && !question.situation
        ? question.prompt.length
        : Number.POSITIVE_INFINITY,
  }))
  .sort((a, b) => a.rank - b.rank)
  .map((question) => question.id);

export async function currentQuestionId(page: Page): Promise<string> {
  const id = await page.locator('[data-question-id]').first().getAttribute('data-question-id');
  if (!id) throw new Error('No question on screen');
  return id;
}

/** Picks the right (or a wrong) answer of the question on screen, without submitting it. */
export async function chooseAnswer(page: Page, correct = true): Promise<QuestionData> {
  const id = await currentQuestionId(page);
  const question = questionData.get(id);
  if (!question) throw new Error(`Unknown question ${id}`);
  const frame = page.locator(`[data-question-id="${id}"]`);
  switch (question.type) {
    case 'single': {
      const target = question.options.findIndex((option) =>
        correct ? option.id === question.answer : option.id !== question.answer,
      );
      await frame.locator('label').nth(target).click();
      break;
    }
    case 'multiple': {
      const picks = correct
        ? question.answers
        : [question.options.find((option) => !question.answers.includes(option.id))?.id ?? ''];
      for (const pick of picks) {
        await frame
          .locator('label')
          .nth(question.options.findIndex((option) => option.id === pick))
          .click();
      }
      break;
    }
    case 'boolean':
      await frame.getByRole('button', { name: question.answer === correct ? 'Так' : 'Ні' }).click();
      break;
    case 'order':
      if (correct) {
        for (let target = 0; target < question.items.length; target += 1) {
          const item = question.items[target] as Option;
          const handles = await frame
            .locator('li button[aria-pressed]')
            .evaluateAll((buttons: { getAttribute: (name: string) => string | null }[]) =>
              buttons.map((button) => button.getAttribute('aria-label')),
            );
          const at = handles.findIndex((label) => label?.startsWith(`${item.text}. Позиція `));
          for (let step = at; step > target; step -= 1) {
            await frame.getByRole('button', { name: `Вище: ${item.text}`, exact: true }).click();
          }
        }
      }
      break;
  }
  return question;
}

/** Answers the practice question on screen and waits for the feedback. */
export async function checkPractice(page: Page, correct = true): Promise<void> {
  const question = await chooseAnswer(page, correct);
  if (question.type !== 'boolean') {
    await page.getByRole('button', { name: 'Перевірити', exact: true }).click();
  }
  await expect(
    page.getByRole('heading', { name: correct ? /Правильно!/ : /Неправильно|Майже!/ }),
  ).toBeVisible();
}

/** Answers the practice question on screen (with immediate feedback) and continues. */
export async function answerPractice(page: Page, correct = true): Promise<void> {
  await checkPractice(page, correct);
  await page.getByRole('button', { name: correct ? 'Далі' : 'Зрозуміло' }).click();
}

/** Clicks through a lesson to its completion screen, answering every check correctly. */
export async function completeLesson(page: Page): Promise<void> {
  const done = page.getByRole('heading', { level: 1, name: 'Урок завершено!' });
  for (let guard = 0; guard < 60; guard += 1) {
    if (await done.isVisible()) return;
    if ((await page.locator('[data-question-id]').count()) > 0) {
      await answerPractice(page);
    } else {
      await page.getByRole('button', { name: 'Далі', exact: true }).click();
    }
  }
  await expect(done).toBeVisible();
}
