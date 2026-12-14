import { extractRefs } from '../richText';
import type { Media, ModuleContent, Ref, RulePoint } from '../schema';
import type { ContentBundle } from './bundle';

export interface ModuleCoverage {
  module: string;
  /** Refs the module must teach: rule points, signs, markings, signals of what it `covers`. */
  targets: Ref[];
  missingInLessons: Ref[];
  missingInPractice: Ref[];
}

/**
 * For every course module: which of its targets are not taught by any lesson step and not practised
 * by any card or question. A ref to a sub-point (`p:8.7.3`) also covers its parent (`p:8.7`).
 * Repealed points («Виключено…») are not targets; every catalog sign and marking counts as
 * practised, because the recognition trainer generates its questions from the catalogs.
 */
export function coverageReport(bundle: ContentBundle): ModuleCoverage[] {
  const contents = [...bundle.modules.values()];
  const taught = coveredSet(contents.flatMap(lessonRefs));
  const practised = coveredSet([
    ...contents.flatMap(practiceRefs),
    ...recognitionTrainerRefs(bundle),
  ]);

  return bundle.course.modules.map((module) => {
    const targets = moduleTargets(bundle, module.covers);
    return {
      module: module.id,
      targets,
      missingInLessons: targets.filter((ref) => !taught.has(ref)),
      missingInPractice: targets.filter((ref) => !practised.has(ref)),
    };
  });
}

function moduleTargets(
  bundle: ContentBundle,
  covers: ContentBundle['course']['modules'][number]['covers'],
): Ref[] {
  const sections = [...bundle.sections.values()].filter((section) =>
    covers.sections.includes(section.number),
  );
  return [
    ...sections.flatMap((section) =>
      section.points.filter((point) => !isRepealed(point)).map((point): Ref => `p:${point.id}`),
    ),
    ...bundle.signs.signs
      .filter((sign) => covers.signGroups.includes(sign.group))
      .map((sign): Ref => `sign:${sign.id}`),
    ...bundle.markings.markings
      .filter((marking) => covers.markingGroups.includes(marking.group))
      .map((marking): Ref => `mark:${marking.id}`),
    ...(covers.trafficLights
      ? bundle.trafficLights.signals.map((signal): Ref => `light:${signal.id}`)
      : []),
    ...(covers.regulator ? bundle.regulator.signals.map((signal): Ref => `reg:${signal.id}`) : []),
    ...(covers.glossary ? bundle.glossary.terms.map((term): Ref => `term:${term.id}`) : []),
  ];
}

function isRepealed(point: RulePoint): boolean {
  return /^виключено/iu.test(point.text.trim()) && !point.items?.length;
}

function recognitionTrainerRefs(bundle: ContentBundle): Ref[] {
  return [
    ...bundle.signs.signs.map((sign): Ref => `sign:${sign.id}`),
    ...bundle.markings.markings.map((marking): Ref => `mark:${marking.id}`),
  ];
}

function coveredSet(refs: Ref[]): Set<Ref> {
  const covered = new Set<Ref>();
  for (const ref of refs) {
    covered.add(ref);
    if (!ref.startsWith('p:')) continue;
    const parts = ref.slice(2).split('.');
    for (let length = parts.length - 1; length >= 2; length--)
      covered.add(`p:${parts.slice(0, length).join('.')}`);
  }
  return covered;
}

function mediaRefs(media: Media | undefined): Ref[] {
  return media && 'ref' in media ? [media.ref] : [];
}

function lessonRefs(content: ModuleContent): Ref[] {
  const questions = new Map(content.questions.map((question) => [question.id, question]));
  const mnemonics = new Map(content.mnemonics.map((mnemonic) => [mnemonic.id, mnemonic]));
  return content.lessons.flatMap((lesson) =>
    lesson.steps.flatMap((step): Ref[] => {
      switch (step.type) {
        case 'thesis':
        case 'example':
          return [...step.refs, ...extractRefs(step.text), ...mediaRefs(step.media)];
        case 'mnemonic':
          return mnemonics.get(step.mnemonic)?.refs ?? [];
        case 'check':
          return questions.get(step.question)?.refs ?? [];
      }
    }),
  );
}

function practiceRefs(content: ModuleContent): Ref[] {
  return [
    ...content.cards.flatMap((card) => [...card.refs, ...mediaRefs(card.media)]),
    ...content.questions.flatMap((question) => [...question.refs, ...mediaRefs(question.media)]),
  ];
}
