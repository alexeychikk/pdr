import type { z } from 'zod';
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
  type Attributions,
  type Course,
  type Glossary,
  type MarkingsCatalog,
  type ModuleContent,
  type RegulatorCatalog,
  type RulesSection,
  type SignsCatalog,
  type TrafficLightsCatalog,
} from '../schema';

export interface ContentIssue {
  severity: 'error' | 'warning';
  /** File path relative to `src/content/data/`. */
  file: string;
  message: string;
}

/** Parsed content of `src/content/data/`, files keyed by path relative to it. */
export interface ContentBundle {
  sections: Map<string, RulesSection>;
  glossary: Glossary;
  signs: SignsCatalog;
  markings: MarkingsCatalog;
  trafficLights: TrafficLightsCatalog;
  regulator: RegulatorCatalog;
  course: Course;
  attributions: Attributions;
  modules: Map<string, ModuleContent>;
  /** Media files present, relative to `src/content/data/media/`. */
  mediaFiles: Set<string>;
}

export const CONTENT_PATHS = {
  glossary: 'glossary.json',
  signs: 'catalog/signs.json',
  markings: 'catalog/markings.json',
  trafficLights: 'catalog/traffic-lights.json',
  regulator: 'catalog/regulator.json',
  course: 'course/course.json',
  attributions: 'attributions.json',
} as const;

const SECTION_PATH = /^rules\/(\d{2})\.json$/;
const MODULE_PATH = /^course\/modules\/([a-z0-9-]+)\.json$/;

/** Parses raw JSON files with the content schemas; reports schema errors per file. */
export function parseContent(
  files: Record<string, unknown>,
  mediaFiles: Iterable<string>,
): { bundle: ContentBundle; issues: ContentIssue[] } {
  const issues: ContentIssue[] = [];

  function parse<S extends z.ZodType>(
    schema: S,
    file: string,
    data: unknown,
  ): z.output<S> | undefined {
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      const path = issue.path.length ? `${issue.path.join('.')}: ` : '';
      issues.push({ severity: 'error', file, message: `${path}${issue.message}` });
    }
    return undefined;
  }

  function parseSingle<S extends z.ZodType>(
    schema: S,
    file: string,
    fallback: z.output<S>,
  ): z.output<S> {
    if (!(file in files)) {
      issues.push({ severity: 'error', file, message: 'Файл відсутній' });
      return fallback;
    }
    return parse(schema, file, files[file]) ?? fallback;
  }

  const sections = new Map<string, RulesSection>();
  const modules = new Map<string, ModuleContent>();
  const known = new Set<string>(Object.values(CONTENT_PATHS));

  for (const [file, data] of Object.entries(files)) {
    const sectionMatch = SECTION_PATH.exec(file);
    const moduleMatch = MODULE_PATH.exec(file);
    if (sectionMatch) {
      const section = parse(rulesSectionSchema, file, data);
      if (section && section.number !== Number(sectionMatch[1])) {
        issues.push({
          severity: 'error',
          file,
          message: `Номер розділу ${section.number} не збігається з назвою файлу`,
        });
      } else if (section) sections.set(file, section);
    } else if (moduleMatch) {
      const content = parse(moduleContentSchema, file, data);
      if (content && content.module !== moduleMatch[1]) {
        issues.push({
          severity: 'error',
          file,
          message: `Поле module "${content.module}" не збігається з назвою файлу`,
        });
      } else if (content) modules.set(file, content);
    } else if (!known.has(file)) {
      issues.push({ severity: 'error', file, message: 'Невідомий файл контенту' });
    }
  }

  const bundle: ContentBundle = {
    sections,
    modules,
    glossary: parseSingle(glossarySchema, CONTENT_PATHS.glossary, { terms: [] }),
    signs: parseSingle(signsCatalogSchema, CONTENT_PATHS.signs, { groups: [], signs: [] }),
    markings: parseSingle(markingsCatalogSchema, CONTENT_PATHS.markings, {
      groups: [],
      markings: [],
    }),
    trafficLights: parseSingle(trafficLightsCatalogSchema, CONTENT_PATHS.trafficLights, {
      signals: [],
    }),
    regulator: parseSingle(regulatorCatalogSchema, CONTENT_PATHS.regulator, { signals: [] }),
    course: parseSingle(courseSchema, CONTENT_PATHS.course, { modules: [] }),
    attributions: parseSingle(attributionsSchema, CONTENT_PATHS.attributions, {
      licenses: [],
      signs: [],
      images: [],
    }),
    mediaFiles: new Set(mediaFiles),
  };
  return { bundle, issues };
}
