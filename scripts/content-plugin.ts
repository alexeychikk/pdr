import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';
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
} from '../src/content/schema';
import { commonsUploadPath } from './commons';

const VIRTUAL_PREFIX = 'virtual:pdr-';

const SCHEMAS: [RegExp, z.ZodType][] = [
  [/^attributions\.json$/, attributionsSchema],
  [/^glossary\.json$/, glossarySchema],
  [/^course\/course\.json$/, courseSchema],
  [/^course\/modules\/[^/]+\.json$/, moduleContentSchema],
  [/^rules\/\d+\.json$/, rulesSectionSchema],
  [/^catalog\/signs\.json$/, signsCatalogSchema],
  [/^catalog\/markings\.json$/, markingsCatalogSchema],
  [/^catalog\/traffic-lights\.json$/, trafficLightsCatalogSchema],
  [/^catalog\/regulator\.json$/, regulatorCatalogSchema],
];

interface ModuleFile {
  module: string;
  lessons?: { id: string; title: string }[];
}

interface CatalogTexts {
  description: string;
  explanation?: string | undefined;
}

const TEXT_KEYS = new Set(['description', 'explanation']);

function withoutTexts(entry: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(entry).filter(([key]) => !TEXT_KEYS.has(key)));
}

function textsOf({ description, explanation }: CatalogTexts): CatalogTexts {
  return explanation === undefined ? { description } : { description, explanation };
}

function jsonModule(data: unknown): string {
  return `export default JSON.parse(${JSON.stringify(JSON.stringify(data))});`;
}

function schemaFor(dataDir: string, id: string): z.ZodType | undefined {
  if (id.includes('?')) return undefined;
  const path = relative(dataDir, id).split(sep).join('/');
  if (path.startsWith('..')) return undefined;
  return SCHEMAS.find(([pattern]) => pattern.test(path))?.[1];
}

/**
 * Content at build time: every content JSON file is parsed with its schema when it is bundled (an
 * invalid file fails the build, defaults are applied), so the app ships ready data and never parses
 * it at runtime (`JSON.parse` of a string literal is the fastest way to ship large data). Also
 * serves derived views of the content, so pages load only what they show:
 * - `virtual:pdr-course-outline`: lesson ids and titles of every module, without lesson bodies;
 * - `virtual:pdr-content-index`: card, question and exam-question ids of every module and the
 *   glossary term ids;
 * - `virtual:pdr-rules-index`: number, title, kind and point count of every rules section;
 * - `virtual:pdr-catalog-index`: the sign and marking catalogs without their long texts;
 * - `virtual:pdr-catalog-texts`: those texts (`description`, `explanation`) by catalog ref;
 * - `virtual:pdr-commons-images`: upload path and size of every Commons image, by file title.
 */
export function contentPlugin(dataDir: string): Plugin {
  const modulesDir = join(dataDir, 'course', 'modules');
  return {
    name: 'pdr-content',
    enforce: 'pre',
    resolveId(id) {
      return id.startsWith(VIRTUAL_PREFIX) ? `\0${id}` : undefined;
    },
    load(id) {
      if (!id.startsWith(`\0${VIRTUAL_PREFIX}`)) return undefined;
      const name = id.slice(VIRTUAL_PREFIX.length + 1);
      const readJson = (path: string): unknown => {
        this.addWatchFile(path);
        return JSON.parse(readFileSync(path, 'utf8'));
      };
      const readCatalogs = () => ({
        signs: signsCatalogSchema.parse(readJson(join(dataDir, 'catalog', 'signs.json'))),
        markings: markingsCatalogSchema.parse(readJson(join(dataDir, 'catalog', 'markings.json'))),
      });
      const readModules = () =>
        readdirSync(modulesDir)
          .filter((entry) => entry.endsWith('.json'))
          .map((file) => moduleContentSchema.parse(readJson(join(modulesDir, file))));
      switch (name) {
        case 'content-index':
          return jsonModule({
            modules: Object.fromEntries(
              readModules().map(({ module, cards, questions }) => [
                module,
                {
                  cards: cards.map((card) => card.id),
                  questions: questions.map((question) => question.id),
                  examQuestions: questions
                    .filter((question) => question.exam)
                    .map((question) => question.id),
                },
              ]),
            ),
            glossaryTermIds: glossarySchema
              .parse(readJson(join(dataDir, 'glossary.json')))
              .terms.map((term) => term.id),
          });
        case 'course-outline': {
          const outline: Record<string, { id: string; title: string }[]> = {};
          for (const file of readdirSync(modulesDir).filter((entry) => entry.endsWith('.json'))) {
            const content = readJson(join(modulesDir, file)) as ModuleFile;
            outline[content.module] = (content.lessons ?? []).map(({ id: lessonId, title }) => ({
              id: lessonId,
              title,
            }));
          }
          return jsonModule(outline);
        }
        case 'rules-index': {
          const rulesDir = join(dataDir, 'rules');
          const sections = readdirSync(rulesDir)
            .filter((entry) => entry.endsWith('.json'))
            .map((file) => rulesSectionSchema.parse(readJson(join(rulesDir, file))))
            .sort((a, b) => a.number - b.number);
          return jsonModule(
            sections.map(({ number, title, kind, points }) => ({
              number,
              title,
              kind,
              pointCount: points.length,
            })),
          );
        }
        case 'catalog-index': {
          const { signs, markings } = readCatalogs();
          return jsonModule({
            signs: { groups: signs.groups, signs: signs.signs.map(withoutTexts) },
            markings: { groups: markings.groups, markings: markings.markings.map(withoutTexts) },
          });
        }
        case 'catalog-texts': {
          const { signs, markings } = readCatalogs();
          return jsonModule(
            Object.fromEntries([
              ...signs.signs.map((sign) => [`sign:${sign.id}`, textsOf(sign)]),
              ...markings.markings.map((marking) => [`mark:${marking.id}`, textsOf(marking)]),
            ]),
          );
        }
        case 'commons-images': {
          const { images } = attributionsSchema.parse(readJson(join(dataDir, 'attributions.json')));
          return jsonModule(
            Object.fromEntries(
              images.map(({ file, width, height }) => [
                file,
                { path: commonsUploadPath(file), width, height },
              ]),
            ),
          );
        }
        default:
          return this.error(`Unknown content module ${id}`);
      }
    },
    transform(code, id) {
      const schema = schemaFor(dataDir, id);
      if (!schema) return undefined;
      const result = schema.safeParse(JSON.parse(code));
      if (!result.success) {
        this.error(`Invalid content ${relative(dataDir, id)}: ${result.error.message}`);
      }
      return { code: jsonModule(result.data), moduleType: 'js', map: null };
    },
  };
}
