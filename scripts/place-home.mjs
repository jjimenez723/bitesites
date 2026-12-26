// Puts the static home page (home/) in front of the built app, just before a hosting deploy.
//   dist/app.html     <- the React app: every other route, and /start (the previous home page)
//   dist/index.html   <- home/index.html
//   dist/home-assets/ <- home/assets plus the bundled analytics
// Runs from firebase.json's hosting predeploy. Safe to run twice.
import { build } from 'esbuild';
import { cpSync, existsSync, readFileSync, renameSync, rmSync } from 'node:fs';

const MARK = 'id="fx"'; // only the static home page has the animated hero canvas
if (!existsSync('dist/index.html')) throw new Error('dist/index.html is missing: run "npm run build" first.');
const isHome = readFileSync('dist/index.html', 'utf8').includes(MARK);
if (!isHome) renameSync('dist/index.html', 'dist/app.html');
if (!existsSync('dist/app.html')) throw new Error('dist/app.html is missing: run "npm run build" again.');

rmSync('dist/home-assets', { recursive: true, force: true });
cpSync('home/assets', 'dist/home-assets', { recursive: true });
cpSync('home/index.html', 'dist/index.html');

await build({
  entryPoints: { analytics: 'home/analytics-entry.js', bites: 'home/bites-entry.js' },
  outdir: 'dist/home-assets',
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: 'es2020',
  chunkNames: 'chunk-[hash]',
  define: { 'import.meta.env': JSON.stringify({ VITE_SITE_VERSION: `home-${new Date().toISOString().slice(0, 10)}` }) },
  logLevel: 'warning'
});
console.log('home page placed in dist/');
