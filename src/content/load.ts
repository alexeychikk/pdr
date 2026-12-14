import attributionsJson from './data/attributions.json';
import courseJson from './data/course/course.json';
import glossaryJson from './data/glossary.json';
import markingsJson from './data/catalog/markings.json';
import regulatorJson from './data/catalog/regulator.json';
import signsJson from './data/catalog/signs.json';
import trafficLightsJson from './data/catalog/traffic-lights.json';
import {
  attributionsSchema,
  courseSchema,
  glossarySchema,
  markingsCatalogSchema,
  moduleContentSchema,
  regulatorCatalogSchema,
  rulesSectionSchema,
  signsCatalogSchema,
  trafficLightsCatalogSchema,
  type Media,
  type ModuleContent,
  type RulesSection,
} from './schema';

/** Small, always-needed content is bundled eagerly and parsed once (schema defaults applied). */
export const course = courseSchema.parse(courseJson);
export const glossary = glossarySchema.parse(glossaryJson);
export const signs = signsCatalogSchema.parse(signsJson);
export const markings = markingsCatalogSchema.parse(markingsJson);
export const trafficLights = trafficLightsCatalogSchema.parse(trafficLightsJson);
export const regulator = regulatorCatalogSchema.parse(regulatorJson);
export const attributions = attributionsSchema.parse(attributionsJson);

const sectionFiles = import.meta.glob<unknown>('./data/rules/*.json', { import: 'default' });
const moduleFiles = import.meta.glob<unknown>('./data/course/modules/*.json', {
  import: 'default',
});
const mediaUrls = import.meta.glob<string>('./data/media/**/*.{svg,png,webp,jpg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** Numbers of the rule sections present in the content, ascending. */
export const sectionNumbers: number[] = Object.keys(sectionFiles)
  .map((path) => Number(/(\d+)\.json$/.exec(path)?.[1]))
  .sort((a, b) => a - b);

/** Loads one rules section (code-split per section). */
export async function loadSection(number: number): Promise<RulesSection | undefined> {
  const loader = sectionFiles[`./data/rules/${String(number).padStart(2, '0')}.json`];
  return loader ? rulesSectionSchema.parse(await loader()) : undefined;
}

export async function loadAllSections(): Promise<RulesSection[]> {
  const sections = await Promise.all(sectionNumbers.map(loadSection));
  return sections.filter((section) => section !== undefined);
}

/** Loads the learning content of a module; a module without content yet yields empty lists. */
export async function loadModuleContent(moduleId: string): Promise<ModuleContent> {
  const loader = moduleFiles[`./data/course/modules/${moduleId}.json`];
  if (!loader) return moduleContentSchema.parse({ module: moduleId });
  return moduleContentSchema.parse(await loader());
}

export async function loadAllModuleContent(): Promise<ModuleContent[]> {
  return Promise.all(course.modules.map((module) => loadModuleContent(module.id)));
}

/** URL of a media file given its content path (`signs/2.1.svg`). */
export function mediaUrl(path: string): string | undefined {
  return mediaUrls[`./data/media/${path}`];
}

/** Image URL and alt text of a learning-content media reference. */
export function resolveMedia(media: Media): { url: string; alt: string } | undefined {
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
