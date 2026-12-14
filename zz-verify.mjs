import { chromium } from '@playwright/test';
const [origin, base] = [process.argv[2], process.argv[3]];
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e}`));
const deep = ['', 'rules/10', 'rules/10#p10.3', 'signs/2.1', 'markings/1.1', 'modules/basics', 'modules/basics/lessons/basics.why-rules', 'review', 'exam', 'glossary', 'search?q=обгін', 'trainers/signs-meaning', 'stats', 'settings', 'sources', 'no-such-page'];
for (const path of deep) {
  await page.goto(origin + base + path, { waitUntil: 'networkidle' });
  const h1 = await page.locator('h1').first().textContent({ timeout: 5000 }).catch(() => null);
  const title = await page.title();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  console.log(path.padEnd(42), '|', h1, '|', title, overflow ? '| HORIZONTAL OVERFLOW' : '');
}
await page.goto(origin + base, { waitUntil: 'networkidle' });
const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; return r.active?.scriptURL + ' scope=' + r.scope; });
console.log('SW', sw);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await context.setOffline(true);
for (const path of ['rules/10', 'signs/2.1', 'modules/basics/lessons/basics.why-rules', 'exam']) {
  await page.goto(origin + base + path, { waitUntil: 'load' });
  const h1 = await page.locator('h1').first().textContent({ timeout: 5000 }).catch(() => null);
  const imgs = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length);
  console.log('offline', path.padEnd(34), '|', h1, '| broken images:', imgs);
}
const manifest = await page.evaluate(() => document.querySelector('link[rel=manifest]')?.href);
console.log('manifest', manifest);
console.log('problems', problems.filter((p) => !p.includes('ERR_INTERNET_DISCONNECTED') && !p.includes('404')));
console.log('404 logs', problems.filter((p) => p.includes('404')).length);
await browser.close();
