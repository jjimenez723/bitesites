// Puts the static home page (home/) in front of the built app, just before a hosting deploy.
//   dist/app.html     <- the React app: every other route, and /start (the previous home page)
//   dist/index.html   <- home/index.html
//   dist/home-assets/ <- home/assets plus the bundled analytics
// Runs from firebase.json's hosting predeploy. Safe to run twice.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { socialIcons } from '../src/content/social-icons.js';

const MARK = 'id="fx"'; // only the static home page has the animated hero canvas
if (!existsSync('dist/index.html')) throw new Error('dist/index.html is missing: run "npm run build" first.');
const isHome = readFileSync('dist/index.html', 'utf8').includes(MARK);
if (!isHome) renameSync('dist/index.html', 'dist/app.html');
if (!existsSync('dist/app.html')) throw new Error('dist/app.html is missing: run "npm run build" again.');

// Vite's `import text from 'file?raw'`, for the shared components.
const rawImports = {
  name: 'raw',
  setup(bundler) {
    bundler.onResolve({ filter: /\?raw$/ }, ({ path, resolveDir }) => ({ path: join(resolveDir, path.slice(0, -4)), namespace: 'raw' }));
    bundler.onLoad({ filter: /.*/, namespace: 'raw' }, ({ path }) => ({ contents: readFileSync(path, 'utf8'), loader: 'text' }));
  }
};

rmSync('dist/home-assets', { recursive: true, force: true });
cpSync('home/assets', 'dist/home-assets', { recursive: true });

// <script|style data-inline="file"> in home/index.html: the file, bundled, goes into the page itself.
let page = readFileSync('home/index.html', 'utf8');
for (const [tag, kind, file] of page.matchAll(/<(script|style) data-inline="([^"]+)"><\/\1>/g)) {
  const { outputFiles } = await build({ entryPoints: [file], bundle: true, write: false, minify: true, format: kind === 'script' ? 'iife' : undefined, target: kind === 'script' ? 'es2020' : undefined, logLevel: 'warning' });
  page = page.replace(tag, () => `<${kind}>${outputFiles[0].text.trim()}</${kind}>`);
}
page = page.replace(/<svg data-icon="(\w+)"><\/svg>/g, (_, key) => {
  if (!socialIcons[key]) throw new Error(`home/index.html: no icon called ${key}.`);
  return `<svg class="soc-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${socialIcons[key]}"/></svg>`;
});
if (page.includes('data-inline')) throw new Error('home/index.html: an inline file was not placed.');

// These files keep their names, and browsers and Cloudflare keep them for hours. The page asks for them by content
// (demo.js?v=3f9a...), so a release reaches people who were here before it.
const versioned = file => `${file}?v=${createHash('sha256').update(readFileSync(`dist/${file}`)).digest('hex').slice(0, 10)}`;
const shared = { outdir: 'dist/home-assets', bundle: true, minify: true, target: 'es2020', assetNames: '[name]-[hash]', publicPath: '/home-assets', loader: { '.webp': 'file', '.svg': 'file' }, plugins: [rawImports], logLevel: 'warning' };
await build({ ...shared, entryPoints: { 'agents-live': 'home/agents-live.css' } });

await build({
  ...shared,
  entryPoints: { analytics: 'home/analytics-entry.js', bites: 'home/bites-entry.js', demo: 'home/demo-entry.js' },
  splitting: true,
  format: 'esm',
  chunkNames: 'chunk-[hash]',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': JSON.stringify({ VITE_LIVE_CSS: `/${versioned('home-assets/agents-live.css')}`, VITE_SITE_VERSION: `home-${new Date().toISOString().slice(0, 10)}`, VITE_BYTE_PREVIEW_AGENT: process.env.VITE_BYTE_PREVIEW_AGENT, VITE_BYTE_PREVIEW_DESK: process.env.VITE_BYTE_PREVIEW_DESK, VITE_BYTE_PREVIEW_DESK_CHAT: process.env.VITE_BYTE_PREVIEW_DESK_CHAT }) }
});
for (const name of ['analytics', 'bites', 'demo']) {
  const file = `home-assets/${name}.js`;
  if (!page.includes(`/${file}"`)) throw new Error(`home/index.html does not load ${file}.`);
  page = page.replaceAll(`/${file}"`, `/${versioned(file)}"`);
}
writeFileSync('dist/index.html', page);
console.log('home page placed in dist/');
