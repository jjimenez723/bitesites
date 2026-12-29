// The home page's phone menu. scripts/place-home.mjs bundles this into the page itself, so the button works straight away.
import { startMenu } from '../src/site/menu.js';

startMenu({ nav: document.getElementById('nav') });
