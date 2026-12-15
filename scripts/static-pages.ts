import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { paths } from '../src/app/paths';
import {
  courseSchema,
  markingsCatalogSchema,
  moduleContentSchema,
  rulesSectionSchema,
  signsCatalogSchema,
} from '../src/content/schema';

/** A route that gets its own HTML entry in the build, so static hosts answer it with 200. */
export interface StaticPage {
  path: string;
  title: string;
  description: string;
}

const SITE_SUFFIX = ' — ПДР з нуля';
const DESCRIPTION_LENGTH = 160;

const CATALOG_TRAINERS: { id: string; title: string; description: string }[] = [
  {
    id: 'signs-meaning',
    title: 'Що означає знак',
    description: 'Вікторина з дорожніх знаків України: впізнайте знак за зображенням.',
  },
  {
    id: 'signs-find',
    title: 'Знайдіть знак',
    description: 'Вікторина з дорожніх знаків України: знайдіть потрібний знак серед схожих.',
  },
  {
    id: 'signs-group',
    title: 'Група знака',
    description: 'Вікторина з дорожніх знаків України: визначте групу знака.',
  },
  {
    id: 'markings-meaning',
    title: 'Що означає розмітка',
    description: 'Вікторина з дорожньої розмітки України: впізнайте розмітку за зображенням.',
  },
  {
    id: 'markings-find',
    title: 'Знайдіть розмітку',
    description: 'Вікторина з дорожньої розмітки України: знайдіть потрібну розмітку серед схожих.',
  },
  {
    id: 'markings-group',
    title: 'Вид розмітки',
    description: 'Вікторина з дорожньої розмітки України: горизонтальна чи вертикальна.',
  },
];

const FIXED_PAGES: StaticPage[] = [
  {
    path: paths.welcome(),
    title: 'Вивчайте ПДР крок за кроком',
    description:
      'Курс Правил дорожнього руху України з нуля: короткі уроки, картки з інтервальним повторенням, тренажери й симуляція іспиту.',
  },
  {
    path: paths.rules(),
    title: 'Правила дорожнього руху',
    description:
      'Повний текст Правил дорожнього руху України: усі 35 розділів із поясненнями термінів, знаками й розміткою.',
  },
  {
    path: paths.glossary(),
    title: 'Глосарій',
    description: 'Терміни Правил дорожнього руху України (пункт 1.10) з визначеннями.',
  },
  {
    path: paths.signs(),
    title: 'Дорожні знаки',
    description:
      'Усі дорожні знаки України за групами: зображення, значення та пункти ПДР, що їх згадують.',
  },
  {
    path: paths.markings(),
    title: 'Дорожня розмітка',
    description: 'Горизонтальна й вертикальна дорожня розмітка України: зображення та значення.',
  },
  {
    path: paths.signals(),
    title: 'Світлофор і регулювальник',
    description: 'Сигнали світлофора й регулювальника за ПДР України та що вони дозволяють.',
  },
  {
    path: paths.trainer('traffic-light'),
    title: 'Світлофор',
    description: 'Тренажер сигналів світлофора: хто й куди може рухатися за кожного сигналу.',
  },
  {
    path: paths.trainer('regulator'),
    title: 'Регулювальник',
    description: 'Тренажер сигналів регулювальника: куди можна рухатися за кожного положення.',
  },
  ...CATALOG_TRAINERS.map(({ id, title, description }) => ({
    path: paths.trainer(id),
    title,
    description,
  })),
  {
    path: paths.search(),
    title: 'Пошук',
    description: 'Пошук у Правилах дорожнього руху, знаках, розмітці, термінах і уроках.',
  },
  {
    path: paths.review(),
    title: 'Практика',
    description: 'Щоденне повторення карток ПДР та тренажери знаків, розмітки й сигналів.',
  },
  {
    path: paths.reviewSession(),
    title: 'Повторення карток',
    description:
      'Щоденне повторення карток ПДР з інтервальним повторенням: терміни, знаки, розмітка й сигнали.',
  },
  {
    path: paths.topicTests(),
    title: 'Тести за темами',
    description: 'Тести з Правил дорожнього руху України за темами курсу.',
  },
  {
    path: paths.exam(),
    title: 'Іспит як у сервісному центрі',
    description:
      'Симуляція теоретичного іспиту з ПДР: 20 запитань, 20 хвилин, не більше двох помилок.',
  },
  {
    path: paths.mistakes(),
    title: 'Робота над помилками',
    description: 'Повторіть запитання з ПДР, у яких ви помилилися.',
  },
  {
    path: paths.stats(),
    title: 'Статистика',
    description: 'Ваш прогрес у вивченні ПДР: серія днів, рівень і готовність до іспиту.',
  },
  {
    path: paths.achievements(),
    title: 'Досягнення',
    description: 'Досягнення за навчання Правил дорожнього руху.',
  },
  {
    path: paths.bookmarks(),
    title: 'Закладки',
    description: 'Збережені пункти Правил дорожнього руху.',
  },
  {
    path: paths.settings(),
    title: 'Налаштування',
    description: 'Тема, розмір тексту, щоденна ціль і перенесення прогресу.',
  },
  {
    path: paths.sources(),
    title: 'Джерела та ліцензії',
    description: 'Джерела текстів Правил дорожнього руху та ліцензії зображень знаків.',
  },
];

/** Plain text of content rich text (links keep their label), cut to a meta description. */
export function describe(richText: string): string {
  const plain = richText
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replaceAll('**', '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= DESCRIPTION_LENGTH) return plain;
  const cut = plain.slice(0, DESCRIPTION_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.—-]+$/, '')}…`;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((entry) => entry.endsWith('.json'))
    .sort()
    .map((entry) => join(dir, entry));
}

function rulesPages(dataDir: string): StaticPage[] {
  return jsonFiles(join(dataDir, 'rules'))
    .map((file) => rulesSectionSchema.parse(readJson(file)))
    .sort((a, b) => a.number - b.number)
    .map((section) => ({
      path: paths.section(section.number),
      title: `${section.number}. ${section.title}`,
      description: describe(
        `Розділ ${section.number} Правил дорожнього руху України. ${section.points[0]?.text ?? ''}`,
      ),
    }));
}

function catalogPages(dataDir: string): StaticPage[] {
  const { signs } = signsCatalogSchema.parse(readJson(join(dataDir, 'catalog', 'signs.json')));
  const { markings } = markingsCatalogSchema.parse(
    readJson(join(dataDir, 'catalog', 'markings.json')),
  );
  return [
    ...signs.map((sign) => ({
      path: paths.sign(sign.id),
      title: sign.name,
      description: describe(`Знак ${sign.id} «${sign.name}». ${sign.description}`),
    })),
    ...markings.map((marking) => ({
      path: paths.marking(marking.id),
      title: marking.name,
      description: describe(`Розмітка ${marking.id} «${marking.name}». ${marking.description}`),
    })),
  ];
}

function coursePages(dataDir: string): StaticPage[] {
  const { modules } = courseSchema.parse(readJson(join(dataDir, 'course', 'course.json')));
  const lessonsByModule = new Map(
    jsonFiles(join(dataDir, 'course', 'modules'))
      .map((file) => moduleContentSchema.parse(readJson(file)))
      .map((content) => [content.module, content.lessons] as const),
  );
  return modules.flatMap((module) => [
    { path: paths.module(module.id), title: module.title, description: describe(module.summary) },
    ...(lessonsByModule.get(module.id) ?? []).map((lesson) => ({
      path: paths.lesson(module.id, lesson.id),
      title: lesson.title,
      description: describe(`Урок модуля «${module.title}»: ${lesson.title}. ${module.summary}`),
    })),
    {
      path: paths.moduleTest(module.id),
      title: `Тест модуля «${module.title}»`,
      description: describe(`Тест модуля «${module.title}» з поясненнями. ${module.summary}`),
    },
  ]);
}

/** Every route worth its own HTML entry: fixed screens, rules sections, catalog entries, course. */
export function staticPages(dataDir: string): StaticPage[] {
  return [
    ...FIXED_PAGES,
    ...rulesPages(dataDir),
    ...catalogPages(dataDir),
    ...coursePages(dataDir),
  ];
}

/**
 * Files (relative to the build root) that serve a page: `rules/10.html` answers `/rules/10` on
 * hosts that resolve extensionless URLs (GitHub Pages), and a route that is also a folder of other
 * pages gets `rules/index.html` too, for hosts that redirect `/rules` to `/rules/`.
 */
export function pageFiles(pages: StaticPage[]): { file: string; page: StaticPage }[] {
  const relative = (page: StaticPage) => page.path.replace(/^\//, '');
  const folders = new Set(
    pages.flatMap((page) => {
      const segments = relative(page).split('/');
      return segments.slice(1).map((_, index) => segments.slice(0, index + 1).join('/'));
    }),
  );
  return pages.flatMap((page) => {
    const path = relative(page);
    const files = [{ file: `${path}.html`, page }];
    if (folders.has(path)) files.push({ file: `${path}/index.html`, page });
    return files;
  });
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function replaceOnce(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) throw new Error(`index.html has no ${String(pattern)}`);
  return html.replace(pattern, () => replacement);
}

/** The built `index.html` with the page's title, description and Open Graph tags. */
export function renderPage(template: string, page: StaticPage): string {
  const title = escapeAttribute(`${page.title}${SITE_SUFFIX}`);
  const description = escapeAttribute(page.description);
  let html = replaceOnce(template, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = replaceOnce(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${description}" />`,
  );
  html = replaceOnce(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${title}" />`,
  );
  return replaceOnce(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${description}" />`,
  );
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function siteBase(siteUrl: string): string {
  return siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
}

/** `sitemap.xml` of the home page and every static page, under the published site URL. */
export function renderSitemap(siteUrl: string, pages: StaticPage[]): string {
  const base = siteBase(siteUrl);
  const urls = ['/', ...pages.map((page) => page.path)].map(
    (path) => `  <url><loc>${escapeText(new URL(path.replace(/^\//, ''), base).href)}</loc></url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/** `robots.txt` that also points crawlers at the published `sitemap.xml`. */
export function withSitemapDirective(robots: string, siteUrl: string): string {
  const lines = robots
    .trimEnd()
    .split('\n')
    .filter((line) => !/^sitemap:/i.test(line));
  return [...lines, `Sitemap: ${new URL('sitemap.xml', siteBase(siteUrl)).href}`, ''].join('\n');
}
