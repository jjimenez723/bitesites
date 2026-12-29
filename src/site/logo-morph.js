// One logo, one trip down the page. It is always the nav logo's own drawing (home/index.html and Logo.jsx):
//   1. Home only: starts large in the hero (`hero`) and folds into the one-line logo in the nav.
//   2. Keep scrolling and the brackets slowly close over the letters until only < > is left.
//   3. At the footer (.foot-scene) it leaves the nav and bursts open to fill the width, with its left bracket still whole.
//      When it lands the bracket is bitten, which finishes the logo, and then the footer itself is.
// Poses are in the 500-unit canvas of the BiteSites footer mark (vendored credit footer).
import { scatterCrumbs } from './bites.js';

const clamp = value => Math.min(1, Math.max(0, value));
const ease = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

const LINE = { width: 489, height: 145.01, y: 245 }; // the one-line logo and its centre
const STACK = { width: 455, height: 341, y: 209 }; // brackets over letters
const CLOSED = [112.5, 275]; // where the left and right brackets meet

// The left bracket, with its two bites `size` big (0 is whole, 1 is the logo as drawn).
const BITES = [[57.465, 43.233], [91.602, 18.862]];
const BITE_RADIUS = 24.369;
function leftBracket(size) {
  const [px, py, qx, qy] = [0, 91.953, 146.109, 0];
  const length = Math.hypot(qx - px, qy - py);
  const [ux, uy] = [(qx - px) / length, (qy - py) / length];
  const r = BITE_RADIUS * size;
  const cuts = BITES.map(([x, y]) => {
    const along = (x - px) * ux + (y - py) * uy;
    const off = Math.hypot(x - px - along * ux, y - py - along * uy);
    const half = r > off ? Math.sqrt(r * r - off * off) : 0;
    return half && [along - half, along + half];
  });
  const at = distance => `${(px + distance * ux).toFixed(2)} ${(py + distance * uy).toFixed(2)}`;
  const arc = `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 0 `;
  let edge = '';
  const [first, second] = cuts;
  if (first && second && first[1] > second[0]) {
    const [[ax, ay], [bx, by]] = BITES;
    const gap = Math.hypot(bx - ax, by - ay);
    const rise = Math.sqrt(Math.max(0, r * r - gap * gap / 4));
    const meet = `${((ax + bx) / 2 - rise * (by - ay) / gap).toFixed(2)} ${((ay + by) / 2 + rise * (bx - ax) / gap).toFixed(2)}`;
    edge = `L${at(first[0])}${arc}${meet}${arc}${at(second[1])}`;
  } else cuts.forEach(cut => { if (cut) edge += `L${at(cut[0])}${arc}${at(cut[1])}`; });
  return `M0 91.95${edge}L146.11 0V20.78L60.63 92.64L146.11 166.88V188.33Z`;
}

let count = 0;

export function startLogo({ brand, hero = null }) {
  const svg = brand?.querySelector('svg');
  const group = svg?.querySelector('g');
  if (!group) return undefined;
  const [left, right, letters] = group.children;
  const word = letters.firstElementChild;
  const nav = brand.parentNode;
  const links = nav.querySelector('nav');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  root.classList.add('logo-live');
  // While it is in the hero the drawing lives in this layer, which scrolls with the page. A phone or a busy tab can scroll
  // before any script runs, and a logo pinned to the screen would then be left lying over the text.
  const fly = hero && document.body.appendChild(Object.assign(document.createElement('div'), { className: 'logo-fly' }));
  const seat = hero ? brand : svg; // what holds the logo's place in the nav

  // The brackets eat the letters: whatever is outside the space between them is clipped away.
  const clip = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
  const mouth = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  clip.id = `logo-mouth-${count += 1}`;
  clip.append(mouth);
  svg.prepend(clip);

  let box; let home; let scene; let panel; let mark;
  let landed = false;
  let bite = 1; // how bitten the left bracket is once landed
  let drawnBite = 1;
  let biting = 0;
  let pose = null;
  let framed = '';

  const put = (node, x, y, scale) => node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})`);

  // The svg's own box, in units of its 162 x 48 drawing. It has to be as big as whatever is drawn in it: Safari on iPhone keeps
  // painting only the box it last had, so a logo that grew out of a nav-sized box came back with its sides cut off.
  // The margins hand back the extra size, so the box still takes up 162 x 48 in the page.
  function frame(x = 0, y = 0, width = 162, height = 48) {
    const next = [x, y, width, height].map(value => value.toFixed(2)).join(' ');
    if (next === framed) return;
    framed = next;
    svg.setAttribute('viewBox', next);
    const u = box?.unit || 1;
    const own = width === 162 && height === 48;
    Object.assign(svg.style, own ? { width: '', height: '', margin: '' } : {
      width: `${width * u}px`, height: `${height * u}px`, margin: `${y * u}px ${(162 - x - width) * u}px ${(48 - y - height) * u}px ${x * u}px`
    });
  }

  function measure() {
    frame();
    const b = seat.getBoundingClientRect();
    // `unit` is screen pixels per unit of the svg's own 162 x 48 box; smaller on phones on some pages.
    box = { x: b.left, y: b.top, bottom: b.bottom, centre: b.left + b.width / 2, middle: b.top + b.height / 2, unit: b.width / 162 };
    if (hero) {
      const r = hero.getBoundingClientRect();
      home = { width: r.width, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, x: r.left + r.width / 2 };
      fly.style.left = `${box.x}px`;
      fly.style.top = `${box.y}px`;
    }
    scene = document.querySelector('.foot-scene');
    panel = scene?.querySelector('.foot-panel');
    mark = scene?.querySelector('.foot-mark');
    if (scene) {
      panel.style.setProperty('--nav-h', `${Math.round(nav.getBoundingClientRect().height)}px`);
      // Room to scroll while the footer is held on screen and the logo opens.
      scene.style.height = calm.matches ? '' : `${Math.round(panel.offsetHeight + window.innerHeight * 1.15)}px`;
    }
    draw();
  }

  function draw() {
    const y = window.scrollY;
    const tall = window.innerHeight;
    const small = 48 / LINE.height * box.unit;
    const footTop = scene ? scene.getBoundingClientRect().top : Infinity;

    let fold = hero ? clamp(y / (home.bottom - box.bottom)) : 1;
    if (hero && calm.matches) fold = home.top - y < box.bottom + 8 ? 1 : 0; // reduced motion: one clean switch
    const from = hero ? home.bottom - box.bottom : 40;
    const to = Math.max(from + 1, Math.min(from + tall * 1.4, footTop + y - tall * 0.35));
    const close = calm.matches ? 0 : ease(-0.15, 1, (y - from) / (to - from)) * (y > from ? 1 : 0);
    let open = 0;
    if (scene) open = calm.matches ? Number(footTop < tall * 0.3) : clamp(-footTop / (tall * 0.92));

    if (hero) { sit(fold < 1 ? fly : brand); nav.classList.toggle('over-sky', fold < 1); }
    if (fold < 1) {
      const room = 12; const wide = Math.max(home.width, 162 * box.unit) + room * 2;
      frame((home.x - wide / 2 - box.x) / box.unit, (home.top - room - box.y) / box.unit, wide / box.unit, (home.bottom - home.top + room * 2) / box.unit);
      // Hero. The logo's bottom edge stays put on the page, so it reaches the nav without crossing the text below it.
      // Letters shrink before the brackets come down beside them (`quick`), so the two never touch.
      const e = ease(0, 1, fold); const quick = ease(0, 0.6, fold);
      const scale = mix(home.width / STACK.width, small, e);
      const arms = mix(1.273, 0.77, quick); const armY = mix(38.5, 172.5, e);
      const type = mix(1, 0.604, quick); const typeY = mix(338.5, 241, e);
      const low = Math.max(armY + 188.33 * arms, typeY + 41 * type);
      put(left, mix(22.5, 5.5, quick), armY, arms);
      put(right, mix(291.5, 382, quick), armY, arms);
      put(word, mix(252.5, 250, e) - 252.5 * type, typeY - 338.5 * type, type);
      letters.removeAttribute('clip-path');
      word.style.opacity = '';
      place(mix(home.x, box.centre, e), home.bottom - low * scale, 0, scale);
      setBite(1);
      return;
    }

    // In the footer it can be anywhere on the screen.
    if (open > 0) frame(-box.x / box.unit, -box.y / box.unit, root.clientWidth / box.unit, tall / box.unit); else frame();
    const spread = ease(0.18, 0.95, open);
    let slot = null;
    if (open > 0) slot = mark.getBoundingClientRect();
    const stacked = slot && slot.width / slot.height < 1.9;
    let armY = 172.5; let arms = 0.77; let shut = close * (1 - spread); let lineY = LINE.y;
    let x = [mix(5.5, CLOSED[0], shut), mix(382, CLOSED[1], shut)];
    if (stacked) {
      // Phones: open into the taller logo, letters underneath.
      x = [mix(mix(5.5, CLOSED[0], close), 22.5, spread), mix(mix(382, CLOSED[1], close), 291.5, spread)];
      armY = mix(172.5, 38.5, spread); arms = mix(0.77, 1.273, spread); lineY = mix(LINE.y, STACK.y, spread);
      put(word, 0, 0, 1);
      word.style.opacity = ease(0.5, 0.85, open);
      letters.removeAttribute('clip-path');
    } else {
      put(word, 97.49, 36.55, 0.604);
      word.style.opacity = 1 - ease(0.8, 0.98, shut);
      if (shut > 0) {
        const gap = 7; const [l, r] = x;
        const p = [[l + 60.63 * arms + gap, 92.64], [l + 146.11 * arms + gap, 20.78], [r - gap, 21.45], [r + 85.48 * arms - gap, 95.69], [r - gap, 167.55], [l + 146.11 * arms + gap, 166.88]];
        mouth.setAttribute('points', p.map(([px, py]) => `${px.toFixed(2)},${(armY + py * arms).toFixed(2)}`).join(' '));
        letters.setAttribute('clip-path', `url(#${clip.id})`);
      } else letters.removeAttribute('clip-path');
    }
    put(left, x[0], armY, arms);
    put(right, x[1], armY, arms);

    let scale = small; let centre = box.centre; let middle = box.middle;
    if (slot) {
      const shape = stacked ? STACK : LINE;
      const big = Math.min(slot.width / shape.width, slot.height / shape.height);
      // Drop first, then grow, so it is clear of the nav before it gets wide.
      scale = Math.exp(mix(Math.log(small), Math.log(big), ease(0.12, 0.96, open)));
      centre = mix(box.centre, slot.left + slot.width / 2, open);
      middle = mix(box.middle, slot.top + slot.height / 2, ease(0, 0.62, open));
    }
    place(centre, middle, lineY, scale);
    pose = { x: x[0], y: armY, arms, scale, centre, middle, lineY };

    // Where the links sit on a second row under the logo, let it pass.
    if (links) links.style.opacity = open > 0 && links.getBoundingClientRect().top > box.middle ? 1 - ease(0, 0.035, open) + ease(0.64, 0.78, open) : '';

    if (!open || calm.matches || !root.classList.contains('will-bite')) { land(false, true); setBite(1); return; }
    if (open > 0.97) land(true); else if (open < 0.75) land(false);
    setBite(landed || biting ? bite : 1 - ease(0.05, 0.3, open));
  }

  function sit(holder) {
    if (svg.parentNode !== holder) holder.append(svg);
  }

  // Measured from the nav logo's box: on screen when it is in the nav, on the page when it is in the hero.
  function place(centre, middle, lineY, scale) {
    put(group, (centre - box.x - 250 * scale) / box.unit, (middle - box.y - lineY * scale) / box.unit, scale / box.unit);
  }

  function setBite(size) {
    if (Math.abs(size - drawnBite) < 0.004) return;
    drawnBite = size;
    left.setAttribute('d', leftBracket(size));
  }

  // Runs `bite` to a new size over `time` ms, past it and back when it is a bite rather than a heal.
  function chew(to, time, done) {
    cancelAnimationFrame(biting);
    const start = performance.now(); const first = bite;
    const step = now => {
      const t = clamp((now - start) / time);
      bite = to ? mix(first, 1, t) + Math.sin(Math.PI * t) * 0.22 * t : mix(first, 0, t);
      if (t === 1) { biting = 0; done?.(); } else biting = requestAnimationFrame(step);
      setBite(bite);
    };
    biting = requestAnimationFrame(step);
  }

  function shake(strength) {
    const frames = [0, -1, 0.8, -0.55, 0.3, 0].map((push, i) => ({ transform: `translate(${push * strength}px,${(i % 2 ? 1 : -0.6) * Math.abs(push) * strength}px) rotate(${push * strength * 0.05}deg)` }));
    const how = { duration: 420, easing: 'ease-out' };
    svg.animate(frames, how);
    panel.querySelector('.foot-body')?.animate(frames, how);
  }

  function land(now, quiet = false) {
    if (now === landed) return;
    landed = now;
    if (!now) {
      panel?.classList.remove('is-bitten');
      document.querySelectorAll('.crumb.held').forEach(crumb => crumb.remove());
      if (quiet) { cancelAnimationFrame(biting); biting = 0; bite = 1; } else chew(0, 220);
      return;
    }
    bite = 0;
    chew(1, 240, () => {
      const r = BITE_RADIUS * pose.arms * pose.scale;
      scatterCrumbs({
        points: BITES.map(([bx, by]) => [pose.centre + (pose.x + bx * pose.arms - 250) * pose.scale, pose.middle + (pose.y + by * pose.arms - pose.lineY) * pose.scale]),
        colours: ['#131313', '#131313', '#3b382f'], count: 26, spread: r * 0.9, size: [r * 0.09, r * 0.34], fall: [tall() * 0.2, tall() * 0.5], fixed: true
      });
    });
    shake(Math.min(14, window.innerWidth * 0.012));
    panel.classList.add('is-bitten');
  }

  const tall = () => window.innerHeight;

  // The second bite, out of the footer's own corner. Its shape and timing are in foot.css.
  const cornered = event => {
    if (event.animationName !== 'foot-bite' || !panel) return;
    const k = parseFloat(getComputedStyle(panel).getPropertyValue('--k')) || 1;
    const r = panel.getBoundingClientRect();
    const top = Math.max(0, r.top) + nav.getBoundingClientRect().height;
    scatterCrumbs({
      points: [[-58, 6], [-26, 22], [-6, 54]].map(([px, py]) => [r.right + px * k, top + py * k]),
      colours: ['#FFD21F', '#D9A900', '#FFD21F', '#B98E00'], count: 34, spread: 16 * k, size: [2.2 * k, 7 * k], fall: [tall() * 0.25, tall() * 0.6], fixed: true
    });
  };
  const cornering = event => { if (event.animationName === 'foot-bite') shake(Math.min(20, window.innerWidth * 0.016)); };

  measure();
  // The hero is centred on the screen, so its logo slot moves as the rest of the hero arrives, fonts swap or a line wraps.
  // Observers run before the browser paints, so the logo is never seen anywhere but in its slot.
  const settle = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
  if (hero && settle) [hero.parentNode, hero.closest('section')].forEach(node => settle.observe(node));
  window.addEventListener('scroll', draw, { passive: true }); // the browser sends one a frame, just before it paints
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  window.addEventListener('pageshow', measure);
  document.addEventListener('DOMContentLoaded', measure);
  document.addEventListener('animationstart', cornering);
  document.addEventListener('animationend', cornered);
  document.fonts?.ready.then(measure);
  document.fonts?.addEventListener?.('loadingdone', measure);
  calm.addEventListener?.('change', measure);
  return () => {
    cancelAnimationFrame(biting); settle?.disconnect();
    if (hero) { sit(brand); fly.remove(); }
    window.removeEventListener('scroll', draw);
    window.removeEventListener('resize', measure);
    window.removeEventListener('load', measure);
    window.removeEventListener('pageshow', measure);
    document.removeEventListener('DOMContentLoaded', measure);
    document.removeEventListener('animationstart', cornering);
    document.removeEventListener('animationend', cornered);
    document.fonts?.removeEventListener?.('loadingdone', measure);
    calm.removeEventListener?.('change', measure);
  };
}
