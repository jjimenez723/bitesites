// Bitten cards (.bitten) start whole and are eaten once, when they scroll properly into view: one chomp, then crumbs
// that fall and fade. Cards that arrive together take turns. The chomp itself is in bite.css.
// index.html adds "will-bite" to <html>; without it (reduced motion, no JavaScript) cards are simply shown bitten.
const between = (low, high) => low + Math.random() * (high - low);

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

function dropCrumbs(card) {
  const box = card.getBoundingClientRect();
  const colours = crumbColours(card);
  const edge = document.documentElement.clientWidth - 12;
  for (let i = 0; i < CRUMBS; i += 1) {
    const [x, y] = HOLES[i % HOLES.length];
    const size = between(3.5, i % 3 ? 7 : 10);
    const left = Math.min(edge, box.right + x + between(-15, 15));
    const drift = Math.min(edge - left, between(-16, 22));
    const crumb = document.createElement('i');
    crumb.className = 'crumb';
    crumb.setAttribute('aria-hidden', 'true');
    // On the page rather than in the card, because the card's mask would cut them off.
    Object.assign(crumb.style, {
      left: `${left + window.scrollX}px`,
      top: `${box.top + y + between(-14, 12) + window.scrollY}px`,
      width: `${size}px`,
      height: `${size * between(0.65, 1)}px`,
      background: colours[i % 2],
      borderRadius: `${between(20, 60)}% ${between(20, 60)}% ${between(20, 60)}% ${between(20, 60)}%`
    });
    document.body.append(crumb);
    const spin = between(-220, 220);
    crumb.animate([
      { transform: 'translate(0,0)', opacity: 1, easing: 'cubic-bezier(.2,.7,.5,1)' },
      { transform: `translate(${drift * 0.35}px,${between(-12, -3)}px) rotate(${spin * 0.25}deg)`, opacity: 1, offset: 0.16, easing: 'cubic-bezier(.4,.12,.85,.75)' },
      { opacity: 1, offset: 0.58 },
      { transform: `translate(${drift}px,${between(85, 165)}px) rotate(${spin}deg)`, opacity: 0 }
    ], { duration: between(1100, 1600), fill: 'forwards' }).onfinish = () => crumb.remove();
  }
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
