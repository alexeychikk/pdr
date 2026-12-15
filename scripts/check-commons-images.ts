/**
 * Checks every Wikimedia Commons image of `attributions.json` (`images`) against Commons (needs
 * the network, so it is not part of `pnpm check`): the file exists, its size matches, its license
 * is the one listed, and the thumbnail the app requests is served.
 *
 *   pnpm content:check-images
 */
import { readFileSync } from 'node:fs';
import { attributionsSchema, type CommonsImageAttribution } from '../src/content/schema';
import { COMMONS_THUMB_WIDTHS, commonsThumbUrl } from '../src/content/commonsUrls';
import { commonsUploadPath } from './commons';

const API = 'https://commons.wikimedia.org/w/api.php';
const USER_AGENT = 'pdr-content-check/1.0 (https://github.com/alexeychikk/pdr)';
const BATCH = 40;

/** Commons license short names (`LicenseShortName`) that match each license id of the content. */
const LICENSE_NAMES: Record<CommonsImageAttribution['license'], RegExp> = {
  'public-domain': /^(public domain|pd)/i,
  'cc0-1-0': /^cc0/i,
  'cc-by-2-0': /^cc by 2\.0$/i,
  'cc-by-2-5': /^cc by 2\.5$/i,
  'cc-by-3-0': /^cc by 3\.0$/i,
  'cc-by-4-0': /^cc by 4\.0$/i,
  'cc-by-sa-2-0': /^cc by-sa 2\.0$/i,
  'cc-by-sa-2-5': /^cc by-sa 2\.5$/i,
  'cc-by-sa-3-0': /^cc by-sa 3\.0$/i,
  'cc-by-sa-4-0': /^cc by-sa 4\.0$/i,
};

interface ImageInfoPage {
  title: string;
  missing?: string;
  imageinfo?: { width: number; height: number; extmetadata?: Record<string, { value: string }> }[];
}

async function getJson(params: Record<string, string>): Promise<unknown> {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params }).toString()}`;
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (response.ok) return response.json();
    if (attempt === 5) throw new Error(`${url}: HTTP ${String(response.status)}`);
    await pause(attempt * 2000);
  }
}

async function fetchInfo(files: string[]): Promise<Map<string, ImageInfoPage>> {
  const pages = new Map<string, ImageInfoPage>();
  for (let start = 0; start < files.length; start += BATCH) {
    const batch = files.slice(start, start + BATCH);
    const data = (await getJson({
      action: 'query',
      titles: batch.map((file) => `File:${file}`).join('|'),
      prop: 'imageinfo',
      iiprop: 'size|extmetadata',
      iiextmetadatafilter: 'LicenseShortName',
    })) as { query: { pages: ImageInfoPage[]; normalized?: { from: string; to: string }[] } };
    const normalized = new Map(data.query.normalized?.map(({ from, to }) => [to, from]));
    for (const page of data.query.pages) {
      const title = normalized.get(page.title) ?? page.title;
      pages.set(title.replace(/^File:/, ''), page);
    }
  }
  return pages;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** HTTP status of every thumbnail the app requests for the image (429 is retried with a pause). */
async function thumbnailStatuses(image: CommonsImageAttribution): Promise<number[]> {
  const file = { path: commonsUploadPath(image.file), width: image.width, height: image.height };
  const statuses: number[] = [];
  for (const width of COMMONS_THUMB_WIDTHS) {
    for (let attempt = 1; ; attempt++) {
      const response = await fetch(commonsThumbUrl(file, width), {
        headers: { 'User-Agent': USER_AGENT },
      });
      await response.arrayBuffer();
      if (response.status !== 429 || attempt === 5) {
        statuses.push(response.status);
        break;
      }
      await pause(attempt * 5000);
    }
    await pause(500);
  }
  return statuses;
}

async function main(): Promise<void> {
  const path = new URL('../src/content/data/attributions.json', import.meta.url);
  const { images } = attributionsSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const info = await fetchInfo(images.map((image) => image.file));
  const problems: string[] = [];
  for (const image of images) {
    const page = info.get(image.file);
    const details = page?.imageinfo?.[0];
    if (!page || page.missing !== undefined || !details) {
      problems.push(`${image.file}: файла немає на Commons`);
      continue;
    }
    if (details.width !== image.width || details.height !== image.height) {
      problems.push(
        `${image.file}: розмір ${String(details.width)}×${String(details.height)}, а в attributions.json ${String(image.width)}×${String(image.height)}`,
      );
    }
    const license = details.extmetadata?.LicenseShortName?.value ?? '';
    if (!LICENSE_NAMES[image.license].test(license.trim())) {
      problems.push(
        `${image.file}: ліцензія на Commons «${license}», а в attributions.json ${image.license}`,
      );
    }
    const statuses = await thumbnailStatuses(image);
    if (statuses.some((status) => status !== 200)) {
      problems.push(`${image.file}: мініатюри недоступні (HTTP ${statuses.join(', ')})`);
    }
  }
  console.log(`Перевірено файлів Commons: ${String(images.length)}`);
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length) process.exit(1);
  console.log('✓ Усі файли існують, розміри й ліцензії збігаються.');
}

await main();
