// The home page's logo, from the big hero version down to the footer. scripts/place-home.mjs bundles this into the page
// itself, just after the hero slot, so the logo is in place before the first paint.
import { startLogo } from '../src/site/logo-morph.js';

startLogo({ brand: document.getElementById('brand'), hero: document.getElementById('heroMark') });
