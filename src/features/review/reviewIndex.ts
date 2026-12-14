import { glossaryTermIds, moduleItems } from '../../content/contentIndex';
import { course, markings, regulator, signs, trafficLights } from '../../content/load';
import type { CourseModule } from '../../content/schema';

export interface Deck {
  id: string;
  title: string;
  keys: string[];
}

/** Keys of every flashcard and deck, without the card texts. */
export interface ReviewIndex {
  /** Every review key: module cards in course order, then the generated decks. */
  keys: readonly string[];
  decks: Deck[];
  /** Keys a started module makes eligible as new items in the daily queue, in course order. */
  moduleKeys: Readonly<Record<string, string[]>>;
}

export const GLOSSARY_DECK = 'glossary';
export const SIGNS_DECK = 'signs';
export const MARKINGS_DECK = 'markings';
export const SIGNALS_DECK = 'signals';

export function moduleDeckId(moduleId: string): string {
  return `module-${moduleId}`;
}

function keysCoveredBy(module: CourseModule, cardKeys: readonly string[]): string[] {
  const { covers } = module;
  return [
    ...cardKeys,
    ...(covers.glossary ? glossaryTermIds.map((id) => `term:${id}`) : []),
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

const GENERATED_DECKS: { id: string; title: string; keys: () => string[] }[] = [
  {
    id: GLOSSARY_DECK,
    title: 'Терміни',
    keys: () => glossaryTermIds.map((id) => `term:${id}`),
  },
  {
    id: SIGNS_DECK,
    title: 'Дорожні знаки',
    keys: () => signs.signs.map((sign) => `sign:${sign.id}`),
  },
  {
    id: MARKINGS_DECK,
    title: 'Дорожня розмітка',
    keys: () => markings.markings.map((mark) => `mark:${mark.id}`),
  },
  {
    id: SIGNALS_DECK,
    title: 'Світлофор і регулювальник',
    keys: () => [
      ...trafficLights.signals.map((signal) => `light:${signal.id}`),
      ...regulator.signals.map((signal) => `reg:${signal.id}`),
    ],
  },
];

/** Builds every review key and deck from the card ids of each module and the catalogs. */
export function buildReviewIndex(
  moduleCardIds: (moduleId: string) => readonly string[],
): ReviewIndex {
  const decks: Deck[] = [];
  const moduleKeys: Record<string, string[]> = {};
  for (const module of course.modules) {
    const cardKeys = moduleCardIds(module.id).map((id) => `card:${id}`);
    if (cardKeys.length > 0) {
      decks.push({ id: moduleDeckId(module.id), title: module.title, keys: cardKeys });
    }
    moduleKeys[module.id] = keysCoveredBy(module, cardKeys);
  }
  for (const deck of GENERATED_DECKS)
    decks.push({ id: deck.id, title: deck.title, keys: deck.keys() });
  const keys = [...new Set(decks.flatMap((deck) => deck.keys))];
  return { keys, decks, moduleKeys };
}

/** Every review key and deck, available without loading the module content. */
export const reviewIndex: ReviewIndex = buildReviewIndex((moduleId) => moduleItems(moduleId).cards);
