/**
 * Imports the full text of the rules (sections 1–35) and the glossary of point 1.10 from
 * pdr.infotech.gov.ua into `src/content/data/` (rules/NN.json, glossary.json, rule illustrations).
 *
 *   pnpm content:import-rules            fetch the source, refresh the snapshot, regenerate
 *   pnpm content:import-rules --offline  regenerate from the committed snapshot only
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import {
  convertSnapshot,
  sectionUrl,
  unusedImageTexts,
  unusedSourceFixes,
  type GlossaryTerm,
  type Snapshot,
  type SnapshotSection,
} from './rules-import/convert';

const ROOT = join(import.meta.dirname, '..');
const DATA_DIR = join(ROOT, 'src', 'content', 'data');
const SNAPSHOT_FILE = join(import.meta.dirname, 'rules-import', 'snapshot.json');
const offline = process.argv.includes('--offline');

interface SourceRule {
  number: string;
  content: { uk: string | null };
}
interface SourceTheme {
  number: string;
  name: { uk: string };
  item_traffic_rules: Record<string, SourceRule>;
}

async function fetchSnapshot(): Promise<Snapshot> {
  const url = sectionUrl(1);
  const html = await (await fetch(url)).text();
  const json = /<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s.exec(
    html,
  )?.[1];
  if (!json) throw new Error(`No __NEXT_DATA__ in ${url}`);
  const data = JSON.parse(json) as {
    props: {
      pageProps: { initialState: { theory: { rules: { themes: Record<string, SourceTheme> } } } };
    };
  };
  const themes = Object.values(data.props.pageProps.initialState.theory.rules.themes);
  const sections: SnapshotSection[] = themes
    .map((theme) => ({
      number: Number(theme.number),
      title: theme.name.uk.trim(),
      points: Object.values(theme.item_traffic_rules).map((rule) => ({
        number: rule.number.trim(),
        content: rule.content.uk ?? '',
      })),
    }))
    .sort((a, b) => a.number - b.number);

  const videoIds = sections
    .flatMap((section) => section.points)
    .flatMap((point) => [...point.content.matchAll(/youtube\.com\/embed\/([\w-]{11})/g)])
    .map((match) => match[1] ?? '');
  const videoTitles: Record<string, string> = {};
  for (const id of videoIds) {
    const oembed = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`;
    const response = await fetch(oembed);
    if (response.ok) videoTitles[id] = ((await response.json()) as { title: string }).title;
  }

  return {
    sourceUrl: 'https://pdr.infotech.gov.ua/theory/rules/{1…35}',
    retrievedAt: new Date().toISOString().slice(0, 10),
    sections,
    videoTitles,
  };
}

async function writeJson(path: string, value: unknown): Promise<void> {
  const config = (await resolveConfig(path)) ?? {};
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await format(JSON.stringify(value), { ...config, filepath: path }));
}

/** Curated fields of a glossary term that the import keeps: extra word forms and the image. */
type CuratedTerm = Pick<GlossaryTerm, 'forms'> & { image?: { commons: string; alt: string } };

function readCuratedGlossary(): Map<string, CuratedTerm> {
  const path = join(DATA_DIR, 'glossary.json');
  if (!existsSync(path)) return new Map();
  const glossary = JSON.parse(readFileSync(path, 'utf8')) as {
    terms: (GlossaryTerm & CuratedTerm)[];
  };
  return new Map(
    glossary.terms.map(({ id, forms, image }) => [id, image ? { forms, image } : { forms }]),
  );
}

async function main(): Promise<void> {
  const snapshot = offline
    ? (JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8')) as Snapshot)
    : await fetchSnapshot();
  if (!offline) await writeJson(SNAPSHOT_FILE, snapshot);

  const result = convertSnapshot(snapshot);
  const problems = [
    ...result.problems,
    ...unusedImageTexts(snapshot),
    ...unusedSourceFixes(snapshot),
  ];

  for (const image of result.images) {
    const target = join(DATA_DIR, 'media', image.path);
    if (existsSync(target)) continue;
    if (offline) {
      problems.push(`немає файлу media/${image.path} (${image.url})`);
      continue;
    }
    const response = await fetch(image.url);
    if (!response.ok) {
      problems.push(`не вдалося завантажити ${image.url}: ${String(response.status)}`);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, Buffer.from(await response.arrayBuffer()));
  }

  for (const section of result.sections) {
    const file = join(DATA_DIR, 'rules', `${String(section.number).padStart(2, '0')}.json`);
    await writeJson(file, section);
  }

  const curated = readCuratedGlossary();
  await writeJson(join(DATA_DIR, 'glossary.json'), {
    sourceUrl: sectionUrl(1),
    retrievedAt: snapshot.retrievedAt,
    terms: result.terms.map((term) => {
      const { forms = [], image } = curated.get(term.id) ?? {};
      return {
        ...term,
        forms: [...new Set([...term.forms, ...forms])],
        ...(image ? { image } : {}),
      };
    }),
  });

  console.log(`Джерело: ${snapshot.sourceUrl}, вилучено ${snapshot.retrievedAt}`);
  console.log('Розділ: пунктів у джерелі / у даних');
  let mismatches = 0;
  for (const source of snapshot.sections) {
    const converted = result.sections.find((section) => section.number === source.number);
    const count = converted?.points.length ?? 0;
    if (count !== source.points.length) mismatches += 1;
    console.log(
      `${String(source.number).padStart(2)}: ${String(source.points.length)} / ${String(count)}`,
    );
  }
  console.log(
    `Розділів: ${String(result.sections.length)}, термінів: ${String(result.terms.length)}, ` +
      `ілюстрацій: ${String(result.images.length)}.`,
  );
  for (const problem of problems) console.log(`попередження  ${problem}`);
  process.exitCode = mismatches > 0 || result.sections.length !== 35 ? 1 : 0;
}

await main();
