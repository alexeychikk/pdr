import { extractRefs, findMalformedLinks } from '../richText';
import {
  parseRef,
  type Media,
  type Question,
  type Ref,
  type RefKind,
  type RulePoint,
} from '../schema';
import { CONTENT_PATHS, type ContentBundle, type ContentIssue } from './bundle';

/** Every addressable id in the bundle, per ref kind. */
export type RefIndex = Record<RefKind, Set<string>>;

export function buildRefIndex(bundle: ContentBundle): RefIndex {
  const sections = [...bundle.sections.values()];
  return {
    p: new Set(sections.flatMap((section) => section.points.map((point) => point.id))),
    sec: new Set(sections.map((section) => String(section.number))),
    sign: new Set(bundle.signs.signs.map((sign) => sign.id)),
    mark: new Set(bundle.markings.markings.map((marking) => marking.id)),
    term: new Set(bundle.glossary.terms.map((term) => term.id)),
    light: new Set(bundle.trafficLights.signals.map((signal) => signal.id)),
    reg: new Set(bundle.regulator.signals.map((signal) => signal.id)),
  };
}

/** Every rich text of a rule point, in reading order. */
export function pointTexts(point: RulePoint): string[] {
  return [
    point.text,
    ...(point.items ?? []).flatMap((item) =>
      item.note === undefined ? [item.text] : [item.text, item.note.text],
    ),
    ...(point.tail === undefined ? [] : [point.tail]),
    ...(point.note === undefined ? [] : [point.note.text]),
  ];
}

/**
 * Sign and marking codes the official text refers to (rule sections and glossary definitions).
 * A ref to such a code is valid before the catalog lists it; the catalog must list them all.
 */
export function officialCatalogCodes(bundle: ContentBundle): {
  sign: Set<string>;
  mark: Set<string>;
} {
  const codes = { sign: new Set<string>(), mark: new Set<string>() };
  const texts = [
    ...[...bundle.sections.values()].flatMap((section) => [
      ...section.intro,
      ...section.points.flatMap(pointTexts),
    ]),
    ...bundle.glossary.terms.map((term) => term.definition),
  ];
  for (const ref of texts.flatMap(extractRefs)) {
    const { kind, id } = parseRef(ref);
    if (kind === 'sign' || kind === 'mark') codes[kind].add(id);
  }
  return codes;
}

/** Cross-file checks: unique ids, resolvable refs and media, consistent answers and course order. */
export function checkContent(bundle: ContentBundle): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const error = (file: string, message: string) =>
    issues.push({ severity: 'error', file, message });
  const index = buildRefIndex(bundle);
  const official = officialCatalogCodes(bundle);
  const notInCatalog = { sign: new Set<string>(), mark: new Set<string>() };

  const refsToPendingSections = new Map<string, Set<string>>();
  const checkRef = (file: string, where: string, ref: Ref, allowOfficial = true) => {
    const { kind, id } = parseRef(ref);
    if (index[kind].has(id)) return;
    if (allowOfficial && (kind === 'sign' || kind === 'mark') && official[kind].has(id)) {
      notInCatalog[kind].add(id);
      return;
    }
    const section = sectionOfRuleRef(kind, id);
    if (section !== undefined && !index.sec.has(section)) {
      const pending = refsToPendingSections.get(file) ?? new Set<string>();
      refsToPendingSections.set(file, pending.add(section));
      return;
    }
    error(file, `${where}: посилання ${ref} не існує`);
  };
  const checkText = (file: string, where: string, text: string | undefined) => {
    if (text === undefined) return;
    for (const target of findMalformedLinks(text))
      error(file, `${where}: некоректне посилання (${target})`);
    for (const ref of extractRefs(text)) checkRef(file, where, ref);
  };
  const checkMediaPath = (file: string, where: string, path: string) => {
    if (!bundle.mediaFiles.has(path)) error(file, `${where}: файл media/${path} не знайдено`);
  };
  const commonsFiles = new Set(bundle.attributions.images.map((image) => image.file));
  const usedCommonsFiles = new Set<string>();
  const checkCommonsImage = (file: string, where: string, commons: string) => {
    usedCommonsFiles.add(commons);
    if (!commonsFiles.has(commons))
      error(file, `${where}: файл Commons «${commons}» не описано в attributions.json (images)`);
  };
  const checkMedia = (file: string, where: string, media: Media | undefined) => {
    if (!media) return;
    if ('commons' in media) checkCommonsImage(file, where, media.commons);
    else if ('src' in media) checkMediaPath(file, where, media.src);
    else checkRef(file, where, media.ref, false);
  };
  const checkUnique = (file: string, label: string, ids: string[], seen = new Set<string>()) => {
    for (const id of ids) {
      if (seen.has(id)) error(file, `Повторюваний ${label}: ${id}`);
      seen.add(id);
    }
    return seen;
  };

  const seenPoints = new Set<string>();
  const seenSections = new Set<number>();
  for (const [file, section] of bundle.sections) {
    if (seenSections.has(section.number)) error(file, `Повторюваний розділ ${section.number}`);
    seenSections.add(section.number);
    checkUnique(
      file,
      'пункт',
      section.points.map((point) => point.id),
      seenPoints,
    );
    section.intro.forEach((text, i) => {
      checkText(file, `intro.${i}`, text);
    });
    for (const point of section.points) {
      const where = `пункт ${point.id}`;
      checkText(file, where, point.text);
      for (const item of point.items ?? []) {
        checkText(file, `${where} ${item.label})`, item.text);
        checkText(file, `${where} ${item.label})`, item.note?.text);
        for (const path of item.images ?? []) checkMediaPath(file, `${where} ${item.label})`, path);
      }
      checkText(file, where, point.tail);
      checkText(file, where, point.note?.text);
      for (const path of point.images ?? []) checkMediaPath(file, where, path);
    }
  }

  const glossaryFile = CONTENT_PATHS.glossary;
  checkUnique(
    glossaryFile,
    'термін',
    bundle.glossary.terms.map((term) => term.id),
  );
  for (const term of bundle.glossary.terms) {
    checkText(glossaryFile, `термін ${term.id}`, term.definition);
    checkRef(glossaryFile, `термін ${term.id}`, term.ref as Ref);
    if (term.image) checkCommonsImage(glossaryFile, `термін ${term.id}`, term.image.commons);
  }

  const catalogs = [
    { file: CONTENT_PATHS.signs, label: 'знак', entries: bundle.signs.signs },
    { file: CONTENT_PATHS.markings, label: 'розмітка', entries: bundle.markings.markings },
    {
      file: CONTENT_PATHS.trafficLights,
      label: 'сигнал світлофора',
      entries: bundle.trafficLights.signals,
    },
    {
      file: CONTENT_PATHS.regulator,
      label: 'сигнал регулювальника',
      entries: bundle.regulator.signals,
    },
  ];
  for (const { file, label, entries } of catalogs) {
    checkUnique(
      file,
      label,
      entries.map((entry) => entry.id),
    );
    for (const entry of entries) {
      const where = `${label} ${entry.id}`;
      checkMediaPath(file, where, entry.image);
      checkText(file, where, 'description' in entry ? entry.description : entry.meaning);
      if ('explanation' in entry) checkText(file, where, entry.explanation);
      if ('related' in entry)
        entry.related.forEach((ref) => {
          checkRef(file, where, ref);
        });
      entry.rules.forEach((ref) => {
        checkRef(file, where, ref);
      });
    }
  }
  const signGroups = new Set(bundle.signs.groups.map((group) => group.id));
  for (const sign of bundle.signs.signs) {
    if (!signGroups.has(sign.group))
      error(CONTENT_PATHS.signs, `знак ${sign.id}: невідома група ${sign.group}`);
  }

  const attributionsFile = CONTENT_PATHS.attributions;
  const licenseIds = bundle.attributions.licenses.map((license) => license.id);
  checkUnique(attributionsFile, 'ліцензія', licenseIds);
  checkUnique(
    attributionsFile,
    'атрибуція знака',
    bundle.attributions.signs.map((entry) => entry.sign),
  );
  for (const entry of bundle.attributions.signs) {
    if (!index.sign.has(entry.sign))
      error(attributionsFile, `знак ${entry.sign}: немає в каталозі знаків`);
    if (!licenseIds.includes(entry.license))
      error(attributionsFile, `знак ${entry.sign}: невідома ліцензія ${entry.license}`);
  }
  checkUnique(
    attributionsFile,
    'файл Commons',
    bundle.attributions.images.map((image) => image.file),
  );
  for (const image of bundle.attributions.images) {
    if (!licenseIds.includes(image.license))
      error(attributionsFile, `файл ${image.file}: ліцензії ${image.license} немає в licenses`);
  }

  const courseFile = CONTENT_PATHS.course;
  const moduleOrder = bundle.course.modules.map((module) => module.id);
  checkUnique(courseFile, 'модуль', moduleOrder);
  bundle.course.modules.forEach((module, position) => {
    for (const required of module.requires ?? []) {
      const requiredPosition = moduleOrder.indexOf(required);
      if (requiredPosition === -1 || requiredPosition >= position) {
        error(
          courseFile,
          `модуль ${module.id}: requires "${required}" має бути одним із попередніх модулів`,
        );
      }
    }
  });
  const missingSections = bundle.course.modules
    .flatMap((module) => module.covers.sections)
    .filter((number) => !index.sec.has(String(number)));
  if (missingSections.length) {
    issues.push({
      severity: 'warning',
      file: courseFile,
      message: `Розділи ще не додано: ${missingSections.join(', ')}`,
    });
  }

  const seenLearningIds = new Set<string>();
  for (const [file, content] of bundle.modules) {
    if (!moduleOrder.includes(content.module))
      error(file, `Модуля ${content.module} немає в course.json`);
    const prefix = `${content.module}.`;
    const items = [
      ...content.lessons,
      ...content.mnemonics,
      ...content.cards,
      ...content.questions,
    ];
    checkUnique(
      file,
      'id',
      items.map((item) => item.id),
      seenLearningIds,
    );
    for (const item of items) {
      if (!item.id.startsWith(prefix)) error(file, `${item.id}: id має починатися з "${prefix}"`);
    }
    const questionIds = new Set(content.questions.map((question) => question.id));
    const mnemonicIds = new Set(content.mnemonics.map((mnemonic) => mnemonic.id));

    for (const lesson of content.lessons) {
      lesson.steps.forEach((step, i) => {
        const where = `${lesson.id} крок ${i + 1}`;
        if (step.type === 'check') {
          if (!questionIds.has(step.question))
            error(file, `${where}: питання ${step.question} немає в модулі`);
        } else if (step.type === 'mnemonic') {
          if (!mnemonicIds.has(step.mnemonic))
            error(file, `${where}: мнемоніки ${step.mnemonic} немає в модулі`);
        } else {
          checkText(file, where, step.text);
          checkMedia(file, where, step.media);
          step.refs.forEach((ref) => {
            checkRef(file, where, ref);
          });
        }
      });
    }
    for (const mnemonic of content.mnemonics) {
      checkText(file, mnemonic.id, mnemonic.text);
      mnemonic.refs.forEach((ref) => {
        checkRef(file, mnemonic.id, ref);
      });
    }
    for (const card of content.cards) {
      checkText(file, card.id, card.front);
      checkText(file, card.id, card.back);
      checkMedia(file, card.id, card.media);
      card.refs.forEach((ref) => {
        checkRef(file, card.id, ref);
      });
    }
    for (const question of content.questions) {
      for (const text of [question.prompt, question.situation, question.explanation])
        checkText(file, question.id, text);
      checkMedia(file, question.id, question.media);
      question.refs.forEach((ref) => {
        checkRef(file, question.id, ref);
      });
      for (const message of answerProblems(question)) error(file, `${question.id}: ${message}`);
    }
  }

  const unusedCommonsFiles = [...commonsFiles].filter((file) => !usedCommonsFiles.has(file));
  if (unusedCommonsFiles.length) {
    issues.push({
      severity: 'warning',
      file: attributionsFile,
      message: `Файли Commons без використання в контенті: ${unusedCommonsFiles.join(', ')}`,
    });
  }

  const pendingCatalog = [
    { file: CONTENT_PATHS.signs, label: 'знаків', codes: notInCatalog.sign },
    { file: CONTENT_PATHS.markings, label: 'ліній розмітки', codes: notInCatalog.mark },
  ];
  for (const { file, label, codes } of pendingCatalog) {
    if (codes.size === 0) continue;
    issues.push({
      severity: 'warning',
      file,
      message: `Текст правил посилається на ${String(codes.size)} ${label}, яких ще немає в каталозі: ${[...codes].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(', ')}`,
    });
  }
  for (const [file, sections] of refsToPendingSections) {
    const list = [...sections].sort((a, b) => Number(a) - Number(b)).join(', ');
    issues.push({
      severity: 'warning',
      file,
      message: `Посилання на розділи правил, яких ще не додано: ${list}`,
    });
  }

  return issues;
}

/** Section number a `p:`/`sec:` ref points into; undefined for other ref kinds. */
function sectionOfRuleRef(kind: RefKind, id: string): string | undefined {
  if (kind === 'sec') return id;
  if (kind === 'p') return id.split('.')[0];
  return undefined;
}

/** Answer-key consistency of a single question. */
export function answerProblems(question: Question): string[] {
  const problems: string[] = [];
  const choices =
    question.type === 'order' ? question.items : 'options' in question ? question.options : [];
  const choiceIds = choices.map((choice) => choice.id);
  if (new Set(choiceIds).size !== choiceIds.length) problems.push('варіанти мають повторювані id');
  if (question.type === 'single' && !choiceIds.includes(question.answer)) {
    problems.push(`правильної відповіді "${question.answer}" немає серед варіантів`);
  }
  if (question.type === 'multiple') {
    if (new Set(question.answers).size !== question.answers.length)
      problems.push('правильні відповіді повторюються');
    for (const answer of question.answers) {
      if (!choiceIds.includes(answer))
        problems.push(`правильної відповіді "${answer}" немає серед варіантів`);
    }
    if (question.answers.length === choiceIds.length)
      problems.push('усі варіанти правильні — додайте хибний');
  }
  return problems;
}
