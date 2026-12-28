export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();
const nextStep = new WeakMap();
const intervals = new WeakMap();
const hover = matchMedia('(hover: hover)');
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const rail = entry.target;
    if (entry.isIntersecting && rail.isConnected) {
      visible.add(rail);
      nextStep.set(rail, performance.now() + intervals.get(rail));
    } else visible.delete(rail);
  }
});

export function holdRail(rail, delay = 7500) {
  nextStep.set(rail, performance.now() + delay);
}

export function enableRail(rail, interval = 4900) {
  intervals.set(rail, interval);
  observer.observe(rail);
  rail.addEventListener('pointerdown', () => holdRail(rail), { passive: true });
  rail.addEventListener('wheel', event => {
    if (event.deltaX || event.shiftKey) holdRail(rail);
  }, { passive: true });
  rail.addEventListener('keydown', () => holdRail(rail));
}

export function disableRail(rail) {
  observer.unobserve(rail);
  visible.delete(rail);
}

export function advanceRail(rail, direction = 1) {
  const card = rail.firstElementChild;
  const max = rail.scrollWidth - rail.clientWidth;
  if (!card || max < 4) return;
  const step = card.getBoundingClientRect().width + (parseFloat(getComputedStyle(rail).columnGap) || 0);
  const atEnd = direction > 0 ? rail.scrollLeft >= max - 4 : rail.scrollLeft <= 4;
  const left = atEnd ? (direction > 0 ? 0 : max) : rail.scrollLeft + step * direction;
  rail.scrollTo({ left, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

setInterval(() => {
  if (document.hidden || reducedMotion.matches || document.querySelector('dialog[open]')) return;
  const now = performance.now();
  for (const rail of visible) {
    if (!rail.isConnected || now < nextStep.get(rail) || rail.matches(':focus-visible') ||
        rail.querySelector(':focus-visible') || (hover.matches && rail.querySelector(':scope > :hover'))) continue;
    advanceRail(rail);
    nextStep.set(rail, now + intervals.get(rail));
  }
}, 250);
