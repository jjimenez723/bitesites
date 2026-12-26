// The page behind Byte's call.
//
// Pages open in a same-origin frame under the call panel, so moving around the
// site never drops the call: the static home page and the React pages are
// separate documents, and a normal link between them would. Nothing here looks
// at pixels or asks a model anything. Byte names a page and a few words, and
// this file finds them in the page itself and hands back the real text, so a
// tour costs no more than the talking does.

import { PRICE_TABS, SITE_PAGES, SITE_SECTIONS, SITE_TOURS, SITE_WORK } from '../../functions/byte-site-map.js';

const LOAD_MS = 9000;
const FRAME_STYLE = `
.site-chat,.fab,.bit-launcher{display:none!important}
.byte-ring{position:absolute;z-index:2147483000;pointer-events:none;border:4px solid #131313;border-radius:18px;box-shadow:0 0 0 5px #FFD21F,0 18px 50px rgba(19,19,19,.18);transition:opacity .4s;animation:byteRing .5s cubic-bezier(.34,1.56,.64,1)}
@keyframes byteRing{from{opacity:0;transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.byte-ring{animation:none}}
/* Byte is already on the line, so the demo on this page must not start a second voice. */
.ab-acts button,.ab-call .ab-fine,.ab-call .ab-own{display:none!important}
.ab-acts::before{content:'Finish this call to try it yourself';font-weight:600;padding:12px 0}
/* On a phone the call panel sits over the bottom of the page, so the page can scroll clear of it. */
@media (max-width:700px){body{padding-bottom:190px!important}}
`;
const FILLER = new Set('a an and are at be by can do for from how i in is it its me my of on or our site that the their this to us was we what when where who why will with you your page section about'.split(' '));

let frame = null;
let ring = null;
let ringTarget = null;
const listeners = { moved: null, booking: null };

export const inByteTour = () => { try { return window.self !== window.top && Boolean(window.top.__byteTour); } catch { return false; } };

export function onTour(handlers) { Object.assign(listeners, handlers); }

const doc = () => { try { return frame?.contentDocument || null; } catch { return null; } };
const win = () => frame?.contentWindow || null;
const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
async function until(check, ms = LOAD_MS) {
  const stop = Date.now() + ms;
  for (;;) {
    let value = null;
    try { value = check(); } catch { /* the page is still changing */ }
    if (value || Date.now() > stop) return value || null;
    await wait(60);
  }
}
const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
const clip = (value, size) => { const text = clean(value); return text.length > size ? `${text.slice(0, size).replace(/\s\S*$/, '')}…` : text; };

// ------------------------------------------------------------ the frame

/** The call panel hands over its frame when it mounts, and null when it goes. */
export function setTourFrame(element) {
  frame = element;
  window.__byteTour = Boolean(element);
  if (!element) { ring = null; ringTarget = null; }
}

export const tourPath = () => { try { const { pathname, search, hash } = win().location; return /^https?:/.test(win().location.href) ? pathname + search + hash : ''; } catch { return ''; } };

function dress() {
  const page = doc();
  if (!page?.head || page.getElementById('byte-tour-style')) return;
  page.head.append(Object.assign(page.createElement('style'), { id: 'byte-tour-style', textContent: FRAME_STYLE }));
  // Another site cannot open inside this frame, so its links get a tab of their own.
  page.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (link && /^https?:/.test(link.href) && link.origin !== window.location.origin) link.target = '_blank';
  }, true);
  win().addEventListener('resize', place);
}

/** Runs on every load of the frame, including links the visitor follows themselves. */
export function tourFrameLoaded() {
  if (!tourPath()) return;
  dress();
  watchPath();
}

let lastPath = '';
// True while Byte is moving the page, so her own moves are not reported to her as the visitor's.
let moving = false;
let watcher = 0;
function watchPath() {
  window.clearInterval(watcher);
  watcher = window.setInterval(() => {
    if (!frame) { window.clearInterval(watcher); return; }
    const path = tourPath();
    if (path && path !== lastPath && !moving) { lastPath = path; unring(); listeners.moved?.(path, clean(doc()?.title)); }
  }, 700);
}

async function open(path) {
  moving = true;
  try { return await go(path); } finally { moving = false; }
}

// The page's own scripts have run, and React has drawn it (main.jsx marks #root). The frame's load event also waits for
// every picture and for reCAPTCHA, which kept callers waiting a second on most pages and over five when Google was slow.
function readable() {
  const root = doc().getElementById('root');
  return root ? 'drawn' in root.dataset : win().performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd > 0;
}

async function go(path) {
  if (!await until(() => frame, 3000)) return false;
  const here = tourPath().split(/[?#]/)[0];
  unring();
  if (here !== path) {
    const page = doc();
    // Between two React pages the router can move without a reload.
    if (here && here !== '/' && path !== '/' && page?.getElementById('root')) {
      const target = win();
      target.history.pushState({}, '', path);
      target.dispatchEvent(new target.PopStateEvent('popstate', { state: {} }));
      target.scrollTo(0, 0);
      await wait(120);
    } else {
      frame.src = path;
    }
  }
  lastPath = path;
  const ready = await until(() => tourPath().split(/[?#]/)[0] === path && readable() && doc().querySelector('h1'));
  if (ready) { dress(); watchPath(); }
  return Boolean(ready);
}

// ----------------------------------------------------- finding and pointing

const words = value => clean(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').split(/[^a-z0-9]+/).filter(word => word.length > 1);
const stem = word => word.replace(/(ings?|ers?|ed|es|s)$/, '') || word;
const keywords = value => { const all = words(value); const useful = all.filter(word => !FILLER.has(word)); return (useful.length ? useful : all).map(stem); };
const seen = element => { const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0; };

/** The heading or line that best matches a few words, or null. Headings win over body text. */
export function findOnPage(page, query) {
  const wanted = keywords(query);
  if (!wanted.length) return null;
  let best = null;
  for (const element of page.querySelectorAll('h1,h2,h3,h4,summary,dt,legend,label,li,p,.cap,a.btn,button')) {
    if (element.closest('nav,.site-nav,.byte-ring') || !seen(element)) continue;
    const text = clean(element.textContent);
    if (!text) continue;
    const have = new Set(words(text).map(stem));
    const hits = wanted.filter(word => have.has(word)).length / wanted.length;
    // Half a match is a coincidence: "client work" is not "do you work nationwide".
    if (hits <= 0.5) continue;
    const heading = /^(H[1-4]|SUMMARY|DT|LEGEND)$/.test(element.tagName);
    const score = hits * 10 + (heading ? 2.5 : 0) - Math.min(3, text.length / 160);
    if (!best || score > best.score) best = { element, score };
  }
  return best?.element || null;
}

/** What to draw the ring around: the card or block the words belong to, unless that is most of the page. */
function blockOf(element) {
  const view = win().innerHeight;
  const fits = block => block && seen(block) && block.getBoundingClientRect().height < view * 0.82;
  const card = element.closest('details,article,.step,.bite-card,.bite-panel,.row,.site-foot,form,tr,dl > div,ul.who > li');
  if (fits(card)) return card;
  const parent = element.parentElement;
  if (/^H[1-4]$/.test(element.tagName) && parent && !/^(MAIN|BODY|SECTION)$/.test(parent.tagName) && fits(parent)) return parent;
  return element;
}

function place() {
  if (!ring || !ringTarget?.isConnected) return;
  const box = ringTarget.getBoundingClientRect();
  Object.assign(ring.style, { left: `${box.left + win().scrollX - 12}px`, top: `${box.top + win().scrollY - 12}px`, width: `${box.width + 24}px`, height: `${box.height + 24}px` });
}
function unring() { ring?.remove(); ring = null; ringTarget = null; }

async function point(element) {
  const details = element.closest('details');
  if (details) details.open = true;
  const target = blockOf(element);
  const calm = win().matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = target.getBoundingClientRect();
  // Leave room for the header, and for the call panel along the bottom of a phone.
  const room = win().innerHeight * (win().innerWidth < 700 ? 0.62 : 0.9);
  const top = box.top + win().scrollY - Math.max(96, (room - box.height) / 2);
  win().scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
  unring();
  ringTarget = target;
  ring = Object.assign(doc().createElement('div'), { className: 'byte-ring' });
  doc().body.append(ring);
  place();
  // Pictures and reveals above the target can still push it down.
  [350, 900, 1600].forEach(ms => window.setTimeout(place, ms));
  return target;
}

const passage = element => {
  const card = blockOf(element);
  if (clean(card.textContent).length > 90) return clip(card.innerText || card.textContent, 700);
  const section = element.closest('section') || element.parentElement;
  return clip(section?.innerText || section?.textContent, 700);
};
const outline = page => [...page.querySelectorAll('main h2, main h3, .book-card h2')].filter(seen).map(heading => clip(heading.textContent, 70)).slice(0, 14);

/** Opens the price tab for a service and points at its packages. Null when the words name no service. */
async function pricesFor(section) {
  const id = PRICE_TABS.find(([said]) => said.test(section || ''))?.[1];
  const tab = id && await until(() => doc().getElementById(id), 2000);
  if (!tab) return null;
  tab.click();
  const plans = await until(() => { const panel = doc().getElementById(tab.getAttribute('aria-controls')); return panel && !panel.hidden && panel.querySelector('.plans'); }, 2000);
  if (!plans) return null;
  await point(plans);
  return clip(plans.parentElement.innerText, 1500);
}

// ------------------------------------------------------------- her tools

export const PAGE_TOOLS = {
  async show_page({ page, section } = {}) {
    const entry = SITE_PAGES[page];
    if (!entry) return { ok: false, error: 'unknown_page', note: 'That page is not on the list. Pick one that is.' };
    if (!await open(entry.path)) return { ok: false, error: 'page_did_not_open', note: 'The page did not open. Carry on by voice.' };
    const view = doc();
    const prices = page === 'pricing' ? await pricesFor(section) : null;
    if (prices) return { ok: true, page, title: clip(view.querySelector('h1').textContent, 120), section_found: true, on_screen: prices, note: 'These starting prices are public on this page, no account needed.' };
    const known = section && SITE_SECTIONS[page]?.find(([said]) => said.test(section))?.[1];
    const found = (known && findOnPage(view, known)) || (section ? findOnPage(view, section) : null);
    if (found) await point(found); else win().scrollTo(0, 0);
    const heading = view.querySelector('h1');
    return {
      ok: true, page, title: clip(heading.textContent, 120),
      ...(section ? { section_found: Boolean(found) } : {}),
      on_screen: found ? passage(found) : clip([heading, heading.parentElement?.querySelector('.lead,.sub,p')].map(part => part?.textContent).join('. '), 500),
      headings: outline(view),
      ...(section && !found ? { note: 'Those words are not on this page, so you are at the top of it. To land on a part, call point_at with one of these headings.' } : {}),
      ...(page === 'pricing' && !section ? { note: 'Prices are public on this page, no account needed. Name a service as the section to open its prices.' } : {})
    };
  },

  async point_at({ text } = {}) {
    if (!tourPath()) return { ok: false, error: 'no_page_open', note: 'No page is open. Use show_page first.' };
    const found = findOnPage(doc(), text);
    if (!found) return { ok: false, error: 'not_found', headings: outline(doc()), note: 'That is not on this page. These are its headings.' };
    await point(found);
    return { ok: true, on_screen: passage(found) };
  },

  async show_work({ client } = {}) {
    const entry = SITE_WORK[client];
    if (!entry) return { ok: false, error: 'unknown_client' };
    if (!await open('/')) return { ok: false, error: 'page_did_not_open' };
    const heading = [...doc().querySelectorAll('#work h3')].find(item => clean(item.textContent).includes(entry.find));
    if (!heading) return { ok: false, error: 'not_found' };
    await point(heading);
    return { ok: true, on_screen: passage(heading), note: 'Its short film is playing, without sound.' };
  },

  plan_tour({ need } = {}) {
    const stops = SITE_TOURS[need] || SITE_TOURS.just_looking;
    return { ok: true, stops: stops.map(([page, section]) => ({ page, section })), note: 'One stop at a time, with show_page. Check in before the next.' };
  },

  read_screen() {
    const page = doc();
    if (!tourPath() || !page) return { ok: true, page_open: false, note: 'They only see the call.' };
    const view = win().innerHeight;
    const visible = [...page.querySelectorAll('h1,h2,h3,p,li,summary')].filter(element => { const box = element.getBoundingClientRect(); return box.height > 0 && box.top < view * 0.85 && box.bottom > 60; });
    return {
      ok: true, page_open: true, path: tourPath(), title: clean(page.title),
      in_view: clip(visible.map(element => clean(element.textContent)).join(' / '), 900),
      ...(booking() ? { booking_form: booking().read() } : {})
    };
  }
};

// ------------------------------------------------------- the booking page

const booking = () => { try { return win()?.byteBooking || null; } catch { return null; } };
const ready = async () => (await open('/book')) ? until(() => booking(), 4000) : null;

/** Slot ids carry their own start time: base64url of "startMs:minutes[:host]". */
export function slotStart(slotId) {
  try { return Number(atob(String(slotId).replace(/^slot_/, '').replace(/-/g, '+').replace(/_/g, '/')).split(':')[0]) || 0; } catch { return 0; }
}

export const CALENDAR = {
  isOpen: () => Boolean(booking()),
  async offer(slots, timezone) {
    const page = await ready();
    page?.offer(slots.map(slot => ({ slotId: slot.slotId, startMs: slotStart(slot.slotId) })).filter(slot => slot.startMs), timezone);
    return Boolean(page);
  },
  async choose(slotId) {
    const page = await ready();
    page?.choose({ slotId, startMs: slotStart(slotId) });
    return Boolean(page);
  },
  /** Types the details in, letter by letter, and returns what the form says. */
  async fill(details) {
    const page = booking();
    return page ? page.fill(details) : null;
  },
  read: () => booking()?.read() || null,
  confirm: result => booking()?.confirm(result),
  failed: message => booking()?.failed(message),
  events: handlers => { window.__byteBookingEvents = handlers; }
};
