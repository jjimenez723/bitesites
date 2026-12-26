// Bitten cards (.bitten) start whole and are eaten once, when they scroll properly into view: one chomp, then crumbs
// that fall and fade. Cards that arrive together take turns. The chomp itself is in bite.css.
// index.html adds "will-bite" to <html>; without it (reduced motion, no JavaScript) cards are simply shown bitten.
const between = (low, high) => low + Math.random() * (high - low);
const mixed = ([low, high], share) => low + (high - low) * share;

// The three circles of the bite, measured from the card's top-right corner (same numbers as bite.css).
const HOLES = [[-58, 6], [-26, 22], [-6, 54]];
const CRUMBS = 12;

/* Half the crumbs are the card's own colour, half are a shade off it, so some always show against the card as they fall. */
function crumbColours(card) {
  const colour = getComputedStyle(card).backgroundColor;
  const [r, g, b] = colour.match(/[\d.]+/g).map(Number);
  const [towards, share] = r * 0.3 + g * 0.59 + b * 0.11 < 90 ? [246, 0.38] : [19, 0.24];
  return [colour, `rgb(${[r, g, b].map(value => Math.round(value + (towards - value) * share)).join(',')})`];
}

/* Drops `count` crumbs from around `points` (screen positions) and fades them as they fall. `fixed` crumbs stay with the
   screen instead of the page, for scenes that are held in place while the page scrolls. */
export function scatterCrumbs({ points, colours, count, spread, size, fall, fixed = false }) {
  const edge = document.documentElement.clientWidth - 12;
  for (let i = 0; i < count; i += 1) {
    const [x, y] = points[i % points.length];
    const width = i % 3 ? between(size[0], mixed(size, 0.55)) : between(mixed(size, 0.45), size[1]);
    const left = Math.min(edge, x + between(-spread, spread));
    const drift = Math.min(edge - left, between(-spread, spread * 1.4));
    const crumb = document.createElement('i');
    crumb.className = fixed ? 'crumb held' : 'crumb';
    crumb.setAttribute('aria-hidden', 'true');
    // On the page rather than in the card, because the card's mask would cut them off.
    Object.assign(crumb.style, {
      position: fixed ? 'fixed' : '',
      left: `${left + (fixed ? 0 : window.scrollX)}px`,
      top: `${y + between(-spread, spread * 0.8) + (fixed ? 0 : window.scrollY)}px`,
      width: `${width}px`,
      height: `${width * between(0.65, 1)}px`,
      background: colours[i % colours.length],
      borderRadius: `${between(20, 60)}% ${between(20, 60)}% ${between(20, 60)}% ${between(20, 60)}%`
    });
    document.body.append(crumb);
    const spin = between(-220, 220);
    crumb.animate([
      { transform: 'translate(0,0)', opacity: 1, easing: 'cubic-bezier(.2,.7,.5,1)' },
      { transform: `translate(${drift * 0.35}px,${-between(0.2, 0.8) * spread}px) rotate(${spin * 0.25}deg)`, opacity: 1, offset: 0.16, easing: 'cubic-bezier(.4,.12,.85,.75)' },
      { opacity: 1, offset: 0.58 },
      { transform: `translate(${drift}px,${between(...fall)}px) rotate(${spin}deg)`, opacity: 0 }
    ], { duration: between(1100, 1600), fill: 'forwards' }).onfinish = () => crumb.remove();
  }
}

function dropCrumbs(card) {
  const box = card.getBoundingClientRect();
  scatterCrumbs({ points: HOLES.map(([x, y]) => [box.right + x, box.top + y]), colours: crumbColours(card), count: CRUMBS, spread: 15, size: [3.5, 10], fall: [85, 165] });
}

export function startBites(root) {
  if (!root || !document.documentElement.classList.contains('will-bite')) return undefined;
  const watcher = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }, turn) => {
      target.style.setProperty('--wait', `${turn * 0.22}s`);
      target.setAttribute('data-eaten', '');
      watcher.unobserve(target);
    });
  }, { rootMargin: '0px 0px -22% 0px' });
  const chomped = event => { if (event.animationName === 'bite') dropCrumbs(event.target); };
  root.addEventListener('animationend', chomped);
  const find = () => root.querySelectorAll('.bitten:not([data-eaten])').forEach(card => watcher.observe(card));
  find();
  // Only new elements matter: the home page's rotating word changes text every few seconds.
  const added = new MutationObserver(changes => { if (changes.some(change => [...change.addedNodes].some(node => node.nodeType === 1))) find(); });
  added.observe(root, { childList: true, subtree: true });
  return () => { watcher.disconnect(); added.disconnect(); root.removeEventListener('animationend', chomped); };
}
