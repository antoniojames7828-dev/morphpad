/** Likes are sent to the screen in real taps; each tap counts once. */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_PIXELS = 44;

/** Tells a double tap from a swipe or two separate taps. */
export class DoubleTap {
  constructor() {
    this.last = null;
  }

  /** @returns {boolean} whether this tap completes a double tap (or continues one) */
  tap(x, y, time) {
    const { last } = this;
    this.last = { x, y, time };
    return last !== null && time - last.time < DOUBLE_TAP_MS && Math.hypot(x - last.x, y - last.y) < DOUBLE_TAP_PIXELS;
  }
}

const SHAPES = ['heart', 'heart', 'heart', 'bolt', 'star', 'pad'];
const COLORS = ['#ff4d6d', '#27e5ff', '#0aff7e', '#ffb454', '#ff8fa3'];
const PATHS = {
  heart: 'M12 20.500S3.500 15.300 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6-8.500 11.200-8.500 11.200z',
  bolt: 'M13.500 2 5 13.500h5.500L9.500 22 19 9.800h-6z',
  star: 'M12 2.800l2.800 6 6.500.8-4.800 4.500 1.300 6.500L12 17.300l-5.800 3.300 1.300-6.500L2.700 9.600l6.500-.8z',
  pad: 'M7.500 7h9a5 5 0 0 1 4.900 6.100l-.7 2.900a2.400 2.400 0 0 1-4.200 1L15 15H9l-1.500 2a2.400 2.400 0 0 1-4.200-1l-.7-2.900A5 5 0 0 1 7.500 7z',
};
const MOST_AT_ONCE = 24;

/** Floats a shape up and away from a point inside `layer`. */
export function floatLike(layer, x, y, { big = false } = {}) {
  if (layer.childElementCount >= MOST_AT_ONCE) layer.firstElementChild.remove();
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const node = document.createElement('div');
  node.className = `float-like${big ? ' is-big' : ''}`;
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${PATHS[big ? 'heart' : pick(SHAPES)]}"/></svg>`;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.color = big ? COLORS[0] : pick(COLORS);
  node.style.setProperty('--sway', `${Math.round((Math.random() - 0.65) * 70)}px`);
  node.style.setProperty('--turn', `${Math.round((Math.random() - 0.5) * 50)}deg`);
  node.addEventListener('animationend', () => node.remove());
  layer.append(node);
}
