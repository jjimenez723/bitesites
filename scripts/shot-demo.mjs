// Screenshots of the Byte and Bit demo from the local build tools: node scripts/shot-demo.mjs OUTPUT_DIR
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' }); await server.listen();
const base = server.resolvedUrls.local[0]; const browser = await chromium.launch(); const errors = [];
for (const [name, width, height] of [['desk', 1360, 1000], ['tablet', 900, 1000], ['phone', 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname === '127.0.0.1' && !u.pathname.startsWith('/api/') || /fonts\.g/.test(u.hostname) ? r.continue() : r.abort(); });
  await page.goto(`${base}agents`); await page.addStyleTag({ content: '.site-nav,.site-chat{display:none!important}' }); await page.waitForTimeout(1200);
  const top = () => page.evaluate(() => window.scrollTo(0, document.querySelector('.agents-demo').getBoundingClientRect().top + scrollY - 90));
  await top(); await page.waitForTimeout(5200); await page.locator('.agents-demo').screenshot({ path: `${out}/${name}-barber.png` });
  await page.locator('[data-pick="5"]').click(); await page.locator('.ab-own [name=name]').fill('Rosa’s Bakery'); await page.locator('.ab-own [name=trade]').fill('Bakery'); await page.locator('.ab-own [name=trade]').blur(); await page.waitForTimeout(700);
  await page.locator('.agents-demo').screenshot({ path: `${out}/${name}-own.png` });
  console.log(name, 'overflow', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'demo height', await page.locator('.agents-demo').evaluate(n => n.offsetHeight));
  await page.close();
}
console.log('errors', errors); await browser.close(); await server.close();
