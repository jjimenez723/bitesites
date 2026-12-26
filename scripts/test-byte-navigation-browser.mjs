// Opens every page, tour stop and client film Byte can name, with her real page
// code on a real build, on a computer and a phone. No voice agent, so it is free.
//
//   node scripts/test-byte-navigation-browser.mjs https://<preview or live host>
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { SITE_PAGE_KEYS, SITE_PAGES, SITE_TOURS, SITE_WORK_KEYS } from '../functions/byte-site-map.js';

const base = process.argv[2];
if (!/^https?:\/\//.test(base || '')) throw new Error('Pass the site to test, for example the preview link.');
const bundle = (await build({ stdin: { contents: "import * as tour from './src/lib/byte-tour.js'; window.tour = tour;", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const stops = Object.entries(SITE_TOURS).flatMap(([need, list]) => list.map(([page, section]) => ({ need, page, section })));
// The way people and Byte really ask, with words that must be in what gets highlighted.
const asked = [
  ['home', 'client work', 'Sites that give visitors'], ['home', 'examples of sites you built', 'Sites that give visitors'], ['home', 'the team', 'The people who build it'], ['services', 'six stages', 'Six places'], ['home', 'six systems', 'Six systems'], ['home', 'who it is built for', 'high-value leads'], ['lead_recovery', 'what missed calls cost', 'missed calls'], ['home', 'roofing', 'high-value leads'],
  ['faq', 'Will I own my website', 'own'], ['faq', 'how long will it take', 'long'], ['faq', 'how much does a website cost', 'cost'], ['faq', 'what happens when the AI cannot answer', 'cannot answer'], ['faq', 'calendar and CRM', 'calendar'],
  ['agents', 'calendar and CRM', 'calendar'], ['pricing', 'not sure what you need', 'what you need'], ['pricing', 'websites', '$1,500'], ['pricing', 'AI receptionist', '$300/mo'], ['pricing', 'voice agents', '$300/mo'], ['pricing', 'local growth', '$600'], ['pricing', 'social media', '$1,200'], ['case_study', 'before and after numbers', '17 days'], ['case_study', 'the results', '17 days'], ['new_jersey', 'New York City', 'New York City']
];
const problems = [];
const browser = await chromium.launch();

for (const [device, viewport] of [['computer', { width: 1360, height: 850 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // reCAPTCHA is sometimes slow. Byte must not wait for it, so here it always is.
  await page.route(/recaptcha/, async route => { await new Promise(resolve => setTimeout(resolve, 6000)); await route.continue().catch(() => {}); });
  // A plain file as the outer page, so any error comes from a page Byte opened.
  await page.goto(`${base}/robots.txt`, { timeout: 60000 });
  await page.evaluate(() => { document.body.innerHTML = '<iframe id="tour" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>'; });
  await page.addScriptTag({ content: bundle });
  await page.evaluate(() => {
    const frame = document.getElementById('tour');
    window.tour.setTourFrame(frame);
    frame.addEventListener('load', window.tour.tourFrameLoaded);
    window.stayed = Math.random();
  });
  const stayed = await page.evaluate(() => window.stayed);
  // Run a tool, let the scroll settle, then ask what a visitor would really see.
  const run = async (tool, args) => {
    const from = Date.now();
    const result = await page.evaluate(([name, input]) => window.tour.PAGE_TOOLS[name](input), [tool, args]);
    const ms = Date.now() - from;
    await page.waitForTimeout(1800);
    const view = await page.evaluate(() => {
      const frame = document.getElementById('tour');
      const inside = frame.contentDocument;
      const ring = inside.querySelector('.byte-ring')?.getBoundingClientRect();
      return { path: frame.contentWindow.location.pathname, h1: inside.querySelector('h1')?.textContent.trim().slice(0, 60), tall: frame.contentWindow.innerHeight,
        wide: inside.documentElement.scrollWidth - frame.contentWindow.innerWidth, ring: ring && { top: Math.round(ring.top), bottom: Math.round(ring.bottom) } };
    });
    return { result, ms, view };
  };
  const check = (label, { result, ms, view }, { path, ring }) => {
    const wrong = [];
    if (!result.ok) wrong.push(result.error);
    if (view.path !== path) wrong.push(`landed on ${view.path}`);
    if (view.wide > 1) wrong.push(`${view.wide}px too wide`);
    if (ring && result.section_found === false) wrong.push('section not found');
    if (ring && (!view.ring || view.ring.top > view.tall * 0.75 || view.ring.bottom < 90)) wrong.push(`highlight off screen ${JSON.stringify(view.ring || null)}`);
    if (ms > 4000) wrong.push(`slow: ${ms} ms`);
    if (wrong.length) problems.push(`${device}: ${label}: ${wrong.join(', ')}`);
    console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${device} ${label} ${ms} ms  ${(result.on_screen || '').replace(/\s+/g, ' ').slice(0, 80)}${wrong.length ? `  << ${wrong.join(', ')}` : ''}`);
  };
  for (const key of SITE_PAGE_KEYS) check(`page ${key}`, await run('show_page', { page: key }), { path: SITE_PAGES[key].path });
  for (const { need, page: key, section } of stops) check(`tour ${need} > ${key} "${section}"`, await run('show_page', { page: key, section }), { path: SITE_PAGES[key].path, ring: true });
  for (const [key, section, expected] of asked) {
    const seen = await run('show_page', { page: key, section });
    check(`asked ${key} "${section}"`, seen, { path: SITE_PAGES[key].path, ring: true });
    if (!String(seen.result.on_screen).toLowerCase().includes(expected.toLowerCase())) problems.push(`${device}: "${section}" on ${key} showed: ${String(seen.result.on_screen).slice(0, 90)}`);
  }
  for (const client of SITE_WORK_KEYS) check(`work ${client}`, await run('show_work', { client }), { path: '/', ring: true });
  // The demo on these pages must not start a second voice while Byte is on the line.
  for (const key of ['agents', 'ai_receptionists', 'home']) {
    await run('show_page', { page: key });
    const buttons = await page.evaluate(() => [...document.getElementById('tour').contentDocument.querySelectorAll('.ab-live,.ab-play,.ab-call .ab-self')].map(button => button.getClientRects().length));
    if (!buttons.length) problems.push(`${device}: no demo on ${key}`);
    if (buttons.some(Boolean)) problems.push(`${device}: ${key} offers a second call during a tour`);
  }
  // Unknown names are refused and leave the visitor where they were.
  const lost = await run('show_page', { page: 'https://example.com' });
  if (lost.result.ok || lost.view.path !== '/') problems.push(`${device}: an unknown page was not refused`);
  // The visitor following a link themselves must not lose the call, and Byte must hear about it.
  await page.evaluate(() => { window.moves = []; window.tour.onTour({ moved: path => window.moves.push(path) }); });
  await run('show_page', { page: 'services' });
  await page.evaluate(() => document.getElementById('tour').contentDocument.querySelector('main a[href^="/services/"]').click());
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({ moves: window.moves, stayed: window.stayed }));
  if (after.stayed !== stayed) problems.push(`${device}: the call page reloaded`);
  if (after.moves.length !== 1 || !after.moves[0].startsWith('/services/')) problems.push(`${device}: a visitor's own click was reported as ${JSON.stringify(after.moves)}`);
  if (errors.length) problems.push(`${device}: page errors: ${[...new Set(errors)].join(' | ')}`);
  await page.close();
}
await browser.close();
console.log(problems.length ? `\n${problems.length} problems\n${problems.join('\n')}` : '\nByte navigation passed: every page, tour stop, question and client film, on a computer and a phone.');
process.exitCode = problems.length ? 1 : 0;
