import attributionsJson from './data/attributions.json';
import courseJson from './data/course/course.json';
import regulatorJson from './data/catalog/regulator.json';
import trafficLightsJson from './data/catalog/traffic-lights.json';
import catalogIndex from 'virtual:pdr-catalog-index';
import outline from 'virtual:pdr-course-outline';
import rulesIndex from 'virtual:pdr-rules-index';
import { commonsImage, type ImageSource } from './commonsImages';
import type {
  Attributions,
  CatalogText,
  Course,
  Media,
  ModuleContent,
  Ref,
  RegulatorCatalog,
  RulesSection,
  TrafficLightsCatalog,
} from './schema';

/*
 * Every content JSON file is parsed with its schema at build time (`scripts/content-plugin.ts`):
 * the imported data is already valid and has the schema defaults applied.
 */
export const course = courseJson as unknown as Course;
/** Sign and marking catalogs without their long texts (see `loadCatalogTexts`). */
export const { signs, markings } = catalogIndex;
export const trafficLights = trafficLightsJson as unknown as TrafficLightsCatalog;
export const regulator = regulatorJson as unknown as RegulatorCatalog;
export const attributions = attributionsJson as unknown as Attributions;

let catalogTexts: Readonly<Record<string, CatalogText>> | undefined;
let catalogTextsRequest: Promise<Readonly<Record<string, CatalogText>>> | undefined;

/** Loads the `description` / `explanation` of every sign and marking (a separate chunk). */
export function loadCatalogTexts(): Promise<Readonly<Record<string, CatalogText>>> {
  catalogTextsRequest ??= import('virtual:pdr-catalog-texts').then((module) => {
    catalogTexts = module.default;
    return catalogTexts;
  });
  return catalogTextsRequest;
}

/** Texts of a sign or marking once `loadCatalogTexts` has resolved, otherwise `undefined`. */
export function catalogText(ref: Ref): CatalogText | undefined {
  return catalogTexts?.[ref];
}

export interface LessonOutline {
  id: string;
  title: string;
}

/** Lesson ids and titles of a module, available without loading the module content. */
export function moduleOutline(moduleId: string): readonly LessonOutline[] {
  return outline[moduleId] ?? [];
}

const sectionFiles = import.meta.glob<RulesSection>('./data/rules/*.json', { import: 'default' });
const moduleFiles = import.meta.glob<ModuleContent>('./data/course/modules/*.json', {
  import: 'default',
});
const mediaUrls = import.meta.glob<string>('./data/media/**/*.{svg,png,webp,jpg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** Table of contents of the rules (number, title, kind, point count), without the texts. */
export const sectionSummaries = rulesIndex;

/** Numbers of the rule sections present in the content, ascending. */
export const sectionNumbers: number[] = Object.keys(sectionFiles)
  .map((path) => Number(/(\d+)\.json$/.exec(path)?.[1]))
  .sort((a, b) => a - b);

/** Loads one rules section (code-split per section). */
export async function loadSection(number: number): Promise<RulesSection | undefined> {
  const loader = sectionFiles[`./data/rules/${String(number).padStart(2, '0')}.json`];
  return loader ? await loader() : undefined;
}

export async function loadAllSections(): Promise<RulesSection[]> {
  const sections = await Promise.all(sectionNumbers.map(loadSection));
  return sections.filter((section) => section !== undefined);
}

/** Loads the learning content of a module; a module without content yet yields empty lists. */
export async function loadModuleContent(moduleId: string): Promise<ModuleContent> {
  const loader = moduleFiles[`./data/course/modules/${moduleId}.json`];
  if (!loader) return { module: moduleId, lessons: [], mnemonics: [], cards: [], questions: [] };
  return loader();
}

export async function loadAllModuleContent(): Promise<ModuleContent[]> {
  return Promise.all(course.modules.map((module) => loadModuleContent(module.id)));
}

/** URL of a media file given its content path (`signs/2.1.svg`). */
export function mediaUrl(path: string): string | undefined {
  return mediaUrls[`./data/media/${path}`];
}

/** Image source and alt text of a learning-content media reference. */
export function resolveMedia(media: Media): ImageSource | undefined {
  if ('commons' in media) return commonsImage(media.commons, media.alt);
  if ('src' in media) {
    const url = mediaUrl(media.src);
    return url ? { url, alt: media.alt } : undefined;
  }
  const [kind, id] = media.ref.split(':') as [string, string];
  const entry =
    kind === 'sign'
      ? signs.signs.find((sign) => sign.id === id)
      : kind === 'mark'
        ? markings.markings.find((marking) => marking.id === id)
        : kind === 'light'
          ? trafficLights.signals.find((signal) => signal.id === id)
          : regulator.signals.find((signal) => signal.id === id);
  const url = entry && mediaUrl(entry.image);
  return entry && url ? { url, alt: entry.name } : undefined;
}
