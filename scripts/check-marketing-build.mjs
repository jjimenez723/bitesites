// Stop Hosting releases that omit the public redesign or crawlable SEO pages.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { revenueServices } from '../src/content/revenue.js';
import { faqItems } from '../src/content/faq.js';
import { homeSchema, metadataForPath } from '../src/content/seo.js';
import { socialProfiles } from '../src/content/social.js';
import { caseStudies } from '../src/content/work.js';
import { localPages } from '../src/content/local.js';
import { menuPages } from '../src/content/sitemap.js';

const dist = resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const read = file => readFile(resolve(dist, file), 'utf8');
// "/" is the static page in home/, placed in front of the app by scripts/place-home.mjs.
const home = fileURLToPath(new URL('../home/index.html', import.meta.url));
const routes = ['/', '/audit', '/agents', '/services', '/pricing', '/faq', ...revenueServices.map(service => `/services/${service.slug}`), ...localPages.map(page => page.path), ...caseStudies.map(study => study.path)];
for (const route of routes) {
  const html = route === '/' ? await readFile(home, 'utf8') : await read(`${route.slice(1)}.html`);
  const meta = metadataForPath(route);
  const title = meta.title.replaceAll('&', '&amp;');
  assert.ok(html.includes(`<title>${title}</title>`), `${route}: current search title is missing`);
  assert.ok(html.includes(`<link rel="canonical" href="${meta.canonical}"`), `${route}: canonical URL is missing`);
  assert.match(html, /<h1[\s>]/, `${route}: content must be available without JavaScript`);
  assert.doesNotMatch(html, /(?:src|poster)="\/src\//, `${route}: unpublished source assets found`);
  const schema = JSON.parse(html.match(/<script id="site-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || 'null');
  assert.ok(schema?.['@graph']?.length, `${route}: structured data is missing`);
  if (route === '/') {
    assert.match(html, /Stop losing/, 'The home page headline is missing');
    // home/index.html is edited by hand, so hold it to the same facts as the rest of the site.
    assert.deepEqual(schema, JSON.parse(JSON.stringify(homeSchema)), 'home/index.html structured data differs from homeSchema in src/content/seo.js');
    assert.equal(schema['@graph'].filter(item => item['@type'] === 'Service').length, revenueServices.length);
  }
  for (const { label, url } of socialProfiles) assert.ok(html.includes(`href="${url}"`), `${route}: the ${label} link is missing`);
  const local = localPages.find(page => page.path === route);
  if (local) {
    assert.ok(html.includes(`>${local.h1}</h1>`), `${route}: the page heading is missing from the HTML`);
    assert.equal(schema['@graph'].find(item => item['@type'] === 'FAQPage')?.mainEntity.length, local.faqs.length, `${route}: FAQ structured data does not match the page`);
    assert.ok(schema['@graph'].some(item => item['@type'] === 'Service'), `${route}: Service structured data is missing`);
  }
  const service = revenueServices.find(item => `/services/${item.slug}` === route);
  if (service) assert.equal(schema['@graph'].find(item => item['@type'] === 'FAQPage')?.mainEntity.length, service.faqs.length, `${route}: FAQ structured data does not match the page`);
  if (route === '/faq') {
    assert.equal(schema['@graph'].find(item => item['@type'] === 'FAQPage')?.mainEntity.length, faqItems.length);
  }
}
// Indexable pages a crawler reads without JavaScript must still have a heading.
for (const file of ['book.html', 'terms.html', 'privacy.html']) assert.match(await read(file), /<h1[\s>]/, `${file}: no heading without JavaScript`);
// The phone menu is a list written by hand: it must reach every service, and nothing that does not exist.
const menuLinks = menuPages.flatMap(page => [page, ...(page.under || [])]).map(page => page.to);
for (const { slug } of revenueServices) assert.ok(menuLinks.includes(`/services/${slug}`), `src/content/sitemap.js: /services/${slug} is missing from the menu`);
const homeHtml = await readFile(home, 'utf8');
for (const to of menuLinks) {
  if (to.startsWith('/#')) assert.ok(homeHtml.includes(`id="${to.slice(2)}"`), `src/content/sitemap.js: the home page has no ${to.slice(1)}`);
  else assert.ok(routes.includes(to) || to === '/book', `src/content/sitemap.js: ${to} is not a page`);
}
// Unknown addresses must be a real 404, never the app shell with a 200.
const missing = await read('404.html');
assert.match(missing, /<h1[\s>]/, '404.html: no heading');
assert.match(missing, /<meta name="robots" content="noindex/, '404.html: must not be indexed');
const { hosting } = JSON.parse(await readFile(fileURLToPath(new URL('../firebase.json', import.meta.url)), 'utf8'));
assert.ok(!hosting.rewrites.some(rule => rule.source === '**'), 'firebase.json: a catch-all rewrite turns every missing page into a 200');
assert.match(await read('llms.txt'), /is not affiliated with/, 'llms.txt must say which same-name companies BiteSites is not');
assert.match(await read('robots.txt'), /Sitemap: https:\/\/bitesites.org\/sitemap.xml/);
const bundles = JSON.parse(await read('.vite/manifest.json'));
const entry = Object.values(bundles).find(bundle => bundle.isEntry);
assert.ok(!entry.imports.some(name => name.includes('firebase')), 'Every page would wait for Firebase again: something reachable from src/main.jsx imports it directly. Use lazy() or import().');
assert.ok((await read('book.html')).includes('window.__bookingTimes='), 'book.html no longer asks for the open times early');
const sitemap = await read('sitemap.xml');
for (const route of routes) assert.ok(sitemap.includes(`<loc>https://bitesites.org${route}</loc>`), `${route}: missing from sitemap`);
assert.ok((await readFile(resolve(dist, 'og-cover-v3.jpg'))).length > 0, 'The current share image is missing');
console.log('PASS: Hosting includes the redesigned homepage, service/pricing/FAQ pages, rendered content, structured data, sitemap, robots and share image.');
