// Emit public marketing content as HTML for readers and crawlers without JS.
// Reuse the React view and the metadata used by client-side navigation.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { revenueServices } from '../src/content/revenue.js';
import { metadataForPath, serializeSchema, SITE_URL } from '../src/content/seo.js';
import { faqItems } from '../src/content/faq.js';
import { positioning } from '../src/content/revenue.js';
import { localPages } from '../src/content/local.js';
import { notAffiliated } from '../src/content/business.js';
import { caseStudies } from '../src/content/work.js';
import { socialProfiles } from '../src/content/social.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(root, 'dist');
const escape = value => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function withMetadata(html, meta) {
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(meta.title)}</title>`);
  const tags = [
    ['name', 'description', meta.description],
    ['name', 'robots', meta.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'],
    ['property', 'og:title', meta.socialTitle || meta.title],
    ['property', 'og:description', meta.socialDescription || meta.description],
    ['property', 'og:url', meta.canonical],
    ['name', 'twitter:title', meta.socialTitle || meta.title],
    ['name', 'twitter:description', meta.socialDescription || meta.description]
  ];
  for (const [attribute, key, value] of tags) {
    html = html.replace(new RegExp(`<meta ${attribute}="${key}" content="[^"]*"\\s*/?>`), () => `<meta ${attribute}="${key}" content="${escape(value)}" />`);
  }
  html = html.replace(/<link rel="canonical" href="[^"]*"\s*\/?>/, () => `<link rel="canonical" href="${meta.canonical}" />`);
  html = html.replace(/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '');
  if (meta.schema) html = html.replace('</head>', () => `<script id="site-structured-data" type="application/ld+json">${serializeSchema(meta.schema)}</script>\n</head>`);
  return html;
}

const template = await readFile(path.join(dist, 'index.html'), 'utf8');

// Use Vite's JSX loader without an HTTP server or browser mount. App Check is
// browser-only; disabling it here affects this build-time renderer, not the bundle.
// Router conditions select its ESM exports consistently across supported Node versions.
let currentRoute = '/';
const vite = await createServer({ root, define: { 'import.meta.env.VITE_APPCHECK_ENABLED': '"false"' }, ssr: { noExternal: ['react-router-dom', 'react-router'], resolve: { conditions: ['module-sync', 'node'] } }, server: { middlewareMode: true }, appType: 'custom' });
try {
  const { default: Snapshot } = await vite.ssrLoadModule('/src/site/Snapshot.jsx');
  // Asset imports from Vite's SSR loader refer to source paths. Map them to the hashed build files.
  const manifest = JSON.parse(await readFile(path.join(dist, '.vite/manifest.json'), 'utf8'));
  const assets = Object.entries(manifest).filter(([source]) => source.startsWith('src/')).map(([source, value]) => ['/' + source, '/' + value.file]);
  const render = element => assets.reduce((html, [source, target]) => html.replaceAll(source, target), renderToStaticMarkup(React.createElement(Snapshot, { route: currentRoute }, element)));
  // "/" is the static page in home/; the built template stays the app shell for every other route.
  for (const [route, file] of [['/audit', 'Audit'], ['/agents', 'Agents']]) {
    const { default: Page } = await vite.ssrLoadModule(`/src/pages/${file}.jsx`);
    currentRoute = route;
    const body = render(React.createElement(Page));
    await writeFile(path.join(dist, `${route.slice(1)}.html`), withMetadata(template, metadataForPath(route)).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`));
  }
  const { default: ServicePage } = await vite.ssrLoadModule('/src/pages/ServicePage.jsx');
  await mkdir(path.join(dist, 'services'), { recursive: true });
  for (const service of revenueServices) {
    const html = withMetadata(template, metadataForPath(`/services/${service.slug}`)).replace('<div id="root"></div>', () => `<div id="root">${render(React.createElement(ServicePage, { service }))}</div>`);
    await writeFile(path.join(dist, 'services', `${service.slug}.html`), html);
  }
  const { default: ServicesOverview } = await vite.ssrLoadModule('/src/pages/ServicesOverview.jsx');
  await writeFile(path.join(dist, 'services.html'), withMetadata(template, metadataForPath('/services')).replace('<div id="root"></div>', () => `<div id="root">${render(React.createElement(ServicesOverview))}</div>`));
  const { default: Pricing } = await vite.ssrLoadModule('/src/pages/Pricing.jsx');
  await writeFile(path.join(dist, 'pricing.html'), withMetadata(template, metadataForPath('/pricing')).replace('<div id="root"></div>', () => `<div id="root">${render(React.createElement(Pricing))}</div>`));
  const { default: Faq } = await vite.ssrLoadModule('/src/pages/Faq.jsx');
  const faq = withMetadata(template, metadataForPath('/faq')).replace('<div id="root"></div>', () => `<div id="root">${render(React.createElement(Faq))}</div>`);
  if (!faq.includes('Good questions.') || !faq.includes('application/ld+json')) throw new Error('FAQ pre-render did not produce content and structured data.');
  await writeFile(path.join(dist, 'faq.html'), faq);
  // One page per buyer question (src/content/local.js), rendered in full so the
  // answer, the FAQ and the links are in the HTML an AI crawler fetches.
  const { default: LocalPage } = await vite.ssrLoadModule('/src/pages/LocalPage.jsx');
  for (const page of localPages) {
    const file = path.join(dist, `${page.path.slice(1)}.html`);
    await mkdir(path.dirname(file), { recursive: true });
    currentRoute = page.path;
    const body = render(React.createElement(LocalPage, { page }));
    await writeFile(file, withMetadata(template, metadataForPath(page.path)).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`));
  }
  const { default: CaseStudy } = await vite.ssrLoadModule('/src/pages/CaseStudy.jsx');
  await mkdir(path.join(dist, 'work'), { recursive: true });
  for (const study of caseStudies) {
    currentRoute = study.path;
    const body = render(React.createElement(CaseStudy, { study }));
    await writeFile(path.join(dist, `${study.path.slice(1)}.html`), withMetadata(template, metadataForPath(study.path)).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`));
  }
  // Served by Firebase Hosting, with a 404 status, for any address that has no page.
  // The canonical is dropped: a missing page must not point at an address of its own.
  const { default: NotFound } = await vite.ssrLoadModule('/src/pages/NotFound.jsx');
  currentRoute = '/404';
  const missing = render(React.createElement(NotFound));
  await writeFile(path.join(dist, '404.html'), withMetadata(template, metadataForPath('/404')).replace(/<link rel="canonical"[^>]*>\s*/, '').replace('<div id="root"></div>', () => `<div id="root">${missing}</div>`));
  // The legal pages and the booking page were metadata-only, so a reader without
  // JavaScript got an empty document with no heading. The legal text is static
  // and renders as it is. Booking is a live calendar, so it gets its heading and
  // summary only; a calendar frozen at build time would offer dates that are gone.
  for (const [route, file] of [['/terms', '/src/pages/Terms.jsx'], ['/privacy', '/src/pages/Privacy.jsx']]) {
    const { default: Page } = await vite.ssrLoadModule(file);
    currentRoute = route;
    const body = render(React.createElement(Page));
    await writeFile(path.join(dist, `${route.slice(1)}.html`), withMetadata(template, metadataForPath(route)).replace('<div id="root"></div>', () => `<div id="root">${body}</div>`));
  }
  const book = metadataForPath('/book');
  await writeFile(path.join(dist, 'book.html'), withMetadata(template, book)
    // Ask for the open times before the app has downloaded; src/lib/booking.js picks the answer up.
    .replace('<script type="module"', () => `<script>window.__bookingTimes=fetch('/api/booking-times').then(function(r){return r.ok?r.json():null}).catch(function(){return null})</script>\n    <script type="module"`)
    .replace('<div id="root"></div>', () => `<div id="root"><main class="book-page"><section class="book-card"><aside class="book-summary"><p class="book-kicker">Free consultation</p><h1>Book a consultation</h1><p>${escape(book.description)}</p></aside></section></main></div>`));
  // These routes also need accurate initial metadata on direct requests.
  for (const route of ['/feedback', '/thank-you', '/questionnaire', '/email-preferences', '/coming-soon', '/join']) {
    await writeFile(path.join(dist, `${route.slice(1)}.html`), withMetadata(template, metadataForPath(route)));
  }
  // Plain-text summary for AI assistants and answer engines, built from the
  // same content as the pages so it cannot drift from what the site says.
  const llms = [
    '# BiteSites', '',
    `> ${positioning.about}`, '',
    notAffiliated, '',
    '## Services',
    `- [All services](${SITE_URL}/services): what BiteSites builds and who it helps`,
    ...revenueServices.map(service => `- [${service.label}](${SITE_URL}/services/${service.slug}): ${service.description}`), '',
    '## New Jersey and New York',
    ...localPages.map(page => `- [${page.label}](${SITE_URL}${page.path}): ${page.answer}`), '',
    '## Case studies',
    ...caseStudies.map(study => `- [${study.label}](${SITE_URL}${study.path}): ${study.answer}`), '',
    '## Key pages',
    `- [Free revenue leak audit](${SITE_URL}/audit): five-step project and audit request form`,
    `- [Pricing](${SITE_URL}/pricing): how pricing and project scope work`,
    `- [FAQ](${SITE_URL}/faq): ${faqItems.length} answers about services, AI, pricing, ownership and support`,
    `- [Book a consultation](${SITE_URL}/book)`, '',
    '## Official profiles',
    ...socialProfiles.map(profile => `- [${profile.label}](${profile.url})`), '',
    '## Frequently asked questions',
    ...faqItems.map(item => `### ${item.question}\n${item.answer}\n`)
  ].join('\n');
  await writeFile(path.join(dist, 'llms.txt'), llms + '\n');
  console.log(`Pre-rendered homepage, ${revenueServices.length} service pages, ${localPages.length} local pages, pricing, FAQ, legal pages, and utility route metadata.`);
} finally {
  await vite.close();
}
