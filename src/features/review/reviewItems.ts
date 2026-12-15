import { commonsImage, type ImageSource } from '../../content/commonsImages';
import { glossary } from '../../content/glossary';
import {
  markings,
  mediaUrl,
  regulator,
  resolveMedia,
  signs,
  trafficLights,
} from '../../content/load';
import type { Card, CatalogText, ModuleContent, Ref } from '../../content/schema';
import { buildReviewIndex, type ReviewIndex } from './reviewIndex';

/** One flashcard of the review: a module card or a card generated from the glossary or catalogs. */
export interface ReviewCard {
  /** Spaced-repetition key: `card:<id>`, `term:<slug>`, `sign:<code>`, `mark:<code>`, `light:<slug>`, `reg:<slug>`. */
  key: string;
  prompt: string;
  front?: string;
  media?: ImageSource;
  answerTitle?: string;
  /** Illustration shown with the answer (a glossary term's image). */
  answerMedia?: ImageSource;
  back: string;
  refs: Ref[];
}

export interface ReviewCatalog extends ReviewIndex {
  cards: ReadonlyMap<string, ReviewCard>;
}

const CARD_PROMPT: Record<Card['kind'], string> = {
  term: 'Термін',
  fact: 'Факт',
  number: 'Число',
  sign: 'Знак',
  marking: 'Розмітка',
  signal: 'Сигнал',
};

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
  return glossary.terms.map((term) => {
    const image = term.image && commonsImage(term.image.commons, term.image.alt);
    return {
      key: `term:${term.id}`,
      prompt: 'Що означає термін?',
      front: `**${term.term}**`,
      answerTitle: term.term,
      ...(image ? { answerMedia: image } : {}),
      back: term.definition,
      refs: [`term:${term.id}`, term.ref as Ref],
    };
  });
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

type CatalogTexts = Readonly<Record<string, CatalogText>>;

/** Builds every flashcard and deck from the course content, the catalogs and their texts. */
export function buildReviewCatalog(
  contents: readonly ModuleContent[],
  texts: CatalogTexts,
): ReviewCatalog {
  const byModule = new Map(contents.map((content) => [content.module, content]));
  const cards = new Map<string, ReviewCard>();
  for (const content of contents) {
    for (const card of content.cards.map(moduleCard)) cards.set(card.key, card);
  }
  for (const card of [
    ...glossaryCards(),
    ...signs.signs.map((sign) => catalogCard('sign', sign, texts)),
    ...markings.markings.map((mark) => catalogCard('mark', mark, texts)),
    ...signalCards(),
  ]) {
    cards.set(card.key, card);
  }
  const index = buildReviewIndex(
    (moduleId) => byModule.get(moduleId)?.cards.map((card) => card.id) ?? [],
  );
  return { ...index, cards };
}
