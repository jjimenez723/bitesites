// The phone menu, on every page: the button in the nav (.menu-open) opens a full-screen site map.
// A modal <dialog>, so Escape, focus and screen readers work without extra code. Looks: menu.css. Words: src/content/sitemap.js.
import { menuPages, menuCta, menuPhone } from '../content/sitemap.js';

const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const anchor = ({ label, to }, className) => Object.assign(make('a', className, label), { href: to });

// `go` opens a page without a full load, where the page has a router.
export function startMenu({ nav, go = null }) {
  const button = nav?.querySelector('.menu-open');
  if (!button || typeof HTMLDialogElement === 'undefined') return undefined;

  const sheet = make('dialog', 'menu');
  sheet.setAttribute('aria-label', 'Site menu');
  const inner = make('div', 'menu-in');
  const head = make('div', 'menu-head');
  const close = make('button', 'menu-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close menu');
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4 20 20M20 4 4 20"/></svg>';
  head.append(close, anchor(menuPhone, 'menu-phone'));

  const map = make('nav');
  map.setAttribute('aria-label', 'Site map');
  const list = make('ul', 'menu-list');
  for (const page of menuPages) {
    const item = make('li');
    item.append(anchor(page));
    if (page.under) {
      const more = make('ul', 'menu-under');
      for (const child of page.under) { const row = make('li'); row.append(anchor(child)); more.append(row); }
      item.append(more);
    }
    list.append(item);
  }
  map.append(list);
  inner.append(head, map, anchor(menuCta, 'menu-cta'));
  sheet.append(inner);
  nav.after(sheet);

  const open = () => {
    for (const link of sheet.querySelectorAll('a')) {
      if (link.getAttribute('href') === window.location.pathname) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    sheet.showModal();
    sheet.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
  };
  const closed = () => button.setAttribute('aria-expanded', 'false');
  const follow = event => {
    if (event.target === sheet || event.target.closest('.menu-close')) { sheet.close(); return; }
    const to = event.target.closest('a')?.getAttribute('href');
    if (!to || event.metaKey || event.ctrlKey || event.shiftKey) return;
    sheet.close();
    if (to === '/' && window.location.pathname === '/') { event.preventDefault(); window.scrollTo({ top: 0 }); }
    else if (go && to.startsWith('/') && to !== '/' && !to.includes('#')) { event.preventDefault(); go(to); }
  };
  // Turned to landscape or widened past the phone layout: the links are in the nav again.
  const fit = () => { if (sheet.open && !button.offsetParent && getComputedStyle(button).display === 'none') sheet.close(); };

  button.addEventListener('click', open);
  sheet.addEventListener('click', follow);
  sheet.addEventListener('close', closed);
  window.addEventListener('resize', fit);
  return () => {
    button.removeEventListener('click', open);
    window.removeEventListener('resize', fit);
    sheet.remove();
  };
}
