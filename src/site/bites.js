// Bitten cards (.bitten) start whole and are eaten once, when they scroll properly into view. Cards that arrive
// together take turns. The bites themselves are in bite.css; home/index.html has its own copy of this.
// index.html adds "will-bite" to <html>; without it (reduced motion, no JavaScript) cards are simply shown bitten.
export function startBites(root) {
  if (!root || !document.documentElement.classList.contains('will-bite')) return undefined;
  const watcher = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(({ target }, turn) => {
      target.style.setProperty('--wait', `${turn * 0.22}s`);
      target.setAttribute('data-eaten', '');
      watcher.unobserve(target);
    });
  }, { rootMargin: '0px 0px -22% 0px' });
  const find = () => root.querySelectorAll('.bitten:not([data-eaten])').forEach(card => watcher.observe(card));
  find();
  const added = new MutationObserver(find);
  added.observe(root, { childList: true, subtree: true });
  return () => { watcher.disconnect(); added.disconnect(); };
}
