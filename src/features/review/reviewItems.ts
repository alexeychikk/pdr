import {
  course,
  glossary,
  markings,
  mediaUrl,
  regulator,
  resolveMedia,
  signs,
  trafficLights,
} from '../../content/load';
import type { Card, CatalogText, CourseModule, ModuleContent, Ref } from '../../content/schema';

/** One flashcard of the review: a module card or a card generated from the glossary or catalogs. */
export interface ReviewCard {
  /** Spaced-repetition key: `card:<id>`, `term:<slug>`, `sign:<code>`, `mark:<code>`, `light:<slug>`, `reg:<slug>`. */
  key: string;
  prompt: string;
  front?: string;
  media?: { url: string; alt: string };
  answerTitle?: string;
  back: string;
  refs: Ref[];
}

export interface Deck {
  id: string;
  title: string;
  keys: string[];
}

export interface ReviewCatalog {
  cards: ReadonlyMap<string, ReviewCard>;
  decks: Deck[];
  /** Keys a started module makes eligible as new items in the daily queue, in course order. */
  moduleKeys: Readonly<Record<string, string[]>>;
}

const CARD_PROMPT: Record<Card['kind'], string> = {
  term: 'Термін',
  fact: 'Факт',
  number: 'Число',
  sign: 'Знак',
  marking: 'Розмітка',
  signal: 'Сигнал',
};

export const GLOSSARY_DECK = 'glossary';
export const SIGNS_DECK = 'signs';
export const MARKINGS_DECK = 'markings';
export const SIGNALS_DECK = 'signals';

export function moduleDeckId(moduleId: string): string {
  return `module-${moduleId}`;
}

function moduleCard(card: Card): ReviewCard {
  const media = card.media ? resolveMedia(card.media) : undefined;
  return {
    key: `card:${card.id}`,
    prompt: CARD_PROMPT[card.kind],
    front: card.front,
    ...(media ? { media } : {}),
    back: card.back,
    refs: card.refs,
  };
}

function glossaryCards(): ReviewCard[] {
  return glossary.terms.map((term) => ({
    key: `term:${term.id}`,
    prompt: 'Що означає термін?',
    front: `**${term.term}**`,
    answerTitle: term.term,
    back: term.definition,
    refs: [`term:${term.id}`, term.ref as Ref],
  }));
}

function catalogCard(
  kind: 'sign' | 'mark',
  entry: { id: string; name: string; image: string; rules: Ref[] },
  texts: CatalogTexts,
): ReviewCard {
  const text = texts[`${kind}:${entry.id}`];
  const url = mediaUrl(entry.image);
  const noun = kind === 'sign' ? 'знак' : 'розмітка';
  return {
    key: `${kind}:${entry.id}`,
    prompt: kind === 'sign' ? 'Що означає цей знак?' : 'Що означає ця розмітка?',
    ...(url ? { media: { url, alt: `${noun} для впізнавання` } } : {}),
    answerTitle: `${entry.id} «${entry.name}»`,
    back: text?.explanation ?? text?.description ?? '',
    refs: [`${kind}:${entry.id}` as Ref, ...entry.rules],
  };
}

function signalCard(
  kind: 'light' | 'reg',
  signal: { id: string; name: string; image: string; meaning: string; rules: Ref[] },
): ReviewCard {
  const url = mediaUrl(signal.image);
  return {
    key: `${kind}:${signal.id}`,
    prompt:
      kind === 'light'
        ? 'Що означає цей сигнал світлофора?'
        : 'Що означає цей сигнал регулювальника?',
    ...(url ? { media: { url, alt: 'сигнал для впізнавання' } } : {}),
    answerTitle: signal.name,
    back: signal.meaning,
    refs: [`${kind}:${signal.id}` as Ref, ...signal.rules],
  };
}

function signalCards(): ReviewCard[] {
  return [
    ...trafficLights.signals.map((signal) => signalCard('light', signal)),
    ...regulator.signals.map((signal) => signalCard('reg', signal)),
  ];
}

function keysCoveredBy(module: CourseModule, contents: ModuleContent | undefined): string[] {
  const { covers } = module;
  return [
    ...(contents?.cards ?? []).map((card) => `card:${card.id}`),
    ...(covers.glossary ? glossary.terms.map((term) => `term:${term.id}`) : []),
    ...signs.signs
      .filter((sign) => covers.signGroups.includes(sign.group))
      .map((sign) => `sign:${sign.id}`),
    ...markings.markings
      .filter((marking) => covers.markingGroups.includes(marking.group))
      .map((marking) => `mark:${marking.id}`),
    ...(covers.trafficLights ? trafficLights.signals.map((signal) => `light:${signal.id}`) : []),
    ...(covers.regulator ? regulator.signals.map((signal) => `reg:${signal.id}`) : []),
  ];
}

type CatalogTexts = Readonly<Record<string, CatalogText>>;

/** Builds every flashcard and deck from the course content, the catalogs and their texts. */
export function buildReviewCatalog(
  contents: readonly ModuleContent[],
  texts: CatalogTexts,
): ReviewCatalog {
  const byModule = new Map(contents.map((content) => [content.module, content]));
  const cards = new Map<string, ReviewCard>();
  const decks: Deck[] = [];
  for (const module of course.modules) {
    const moduleCards = (byModule.get(module.id)?.cards ?? []).map(moduleCard);
    for (const card of moduleCards) cards.set(card.key, card);
    if (moduleCards.length > 0) {
      decks.push({
        id: moduleDeckId(module.id),
        title: module.title,
        keys: moduleCards.map((card) => card.key),
      });
    }
  }
  const generated: [string, string, ReviewCard[]][] = [
    [GLOSSARY_DECK, 'Терміни', glossaryCards()],
    [SIGNS_DECK, 'Дорожні знаки', signs.signs.map((sign) => catalogCard('sign', sign, texts))],
    [
      MARKINGS_DECK,
      'Дорожня розмітка',
      markings.markings.map((mark) => catalogCard('mark', mark, texts)),
    ],
    [SIGNALS_DECK, 'Світлофор і регулювальник', signalCards()],
  ];
  for (const [id, title, list] of generated) {
    for (const card of list) cards.set(card.key, card);
    decks.push({ id, title, keys: list.map((card) => card.key) });
  }
  const moduleKeys = Object.fromEntries(
    course.modules.map((module) => [module.id, keysCoveredBy(module, byModule.get(module.id))]),
  );
  return { cards, decks, moduleKeys };
}
