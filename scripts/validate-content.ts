import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  checkContent,
  coverageReport,
  parseContent,
  type ContentIssue,
} from '../src/content/validation';

const DATA_DIR = join(import.meta.dirname, '..', 'src', 'content', 'data');
const MEDIA_DIR = join(DATA_DIR, 'media');
const showCoverage = process.argv.includes('--coverage');

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
}

const files: Record<string, unknown> = {};
const issues: ContentIssue[] = [];
for (const path of listFiles(DATA_DIR).filter((file) => file.endsWith('.json'))) {
  try {
    files[path] = JSON.parse(readFileSync(join(DATA_DIR, path), 'utf8'));
  } catch (error) {
    issues.push({ severity: 'error', file: path, message: `Некоректний JSON: ${String(error)}` });
  }
}

const parsed = parseContent(
  files,
  listFiles(MEDIA_DIR).filter((file) => !file.endsWith('.gitkeep')),
);
issues.push(...parsed.issues, ...checkContent(parsed.bundle));

for (const issue of issues) {
  const mark = issue.severity === 'error' ? 'ПОМИЛКА' : 'попередження';
  console.log(`${mark}  ${issue.file}  ${issue.message}`);
}

if (showCoverage) {
  console.log('\nПокриття (модуль: цілей / без уроку / без картки чи питання)');
  for (const row of coverageReport(parsed.bundle).filter((entry) => entry.targets.length > 0)) {
    console.log(
      `${row.module}: ${row.targets.length} / ${row.missingInLessons.length} / ${row.missingInPractice.length}`,
    );
    if (row.missingInLessons.length) console.log(`  без уроку: ${row.missingInLessons.join(' ')}`);
    if (row.missingInPractice.length)
      console.log(`  без практики: ${row.missingInPractice.join(' ')}`);
  }
}

const errors = issues.filter((issue) => issue.severity === 'error').length;
const { bundle } = parsed;
const questions = [...bundle.modules.values()].reduce(
  (sum, content) => sum + content.questions.length,
  0,
);
console.log(
  `\nРозділів: ${bundle.sections.size}, термінів: ${bundle.glossary.terms.length}, знаків: ${bundle.signs.signs.length}, ` +
    `розмітки: ${bundle.markings.markings.length}, модулів з контентом: ${bundle.modules.size}, питань: ${questions}. ` +
    `Помилок: ${errors}.`,
);
process.exitCode = errors > 0 ? 1 : 0;
