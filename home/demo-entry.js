// The Byte and Bit demo on the home page (src/site/demo), and the live agents behind it.
import { startDemo } from '../src/site/demo/demo.js';
import { trackInteraction } from '../src/lib/analytics';

// Cloudflare in front of bitesites.org ignores range requests, which Safari needs for sound and video (see HOME_PAGE.md).
const media = /(^|\.)bitesites\.org$/.test(location.hostname) ? 'https://bitesites-org.web.app' : '';
let live = null;

const load = () => live ||= Promise.all([
  import('./agents-live.jsx'),
  new Promise((resolve, reject) => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/home-assets/agents-live.css', onload: resolve, onerror: reject }));
  })
]).then(([module]) => module).catch(error => { live = null; throw error; });

const centre = element => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
/* If the live agents cannot load, their own page can still try. */
const open = act => load().then(act).catch(() => { location.href = '/agents'; });

startDemo(document.getElementById('agentDemo'), {
  assets: `${media}/home-assets/calls/`,
  onTalk: ({ scene, from }) => { const origin = centre(from); open(({ openByte }) => openByte({ scene, origin })); },
  onChat: ({ scene, from, text }) => { const origin = centre(from); open(({ openBit }) => openBit({ scene, origin, text })); },
  onWarm: who => { load().then(({ warmByte }) => { if (who === 'byte') warmByte(); }).catch(() => {}); },
  onUse: trackInteraction
});
