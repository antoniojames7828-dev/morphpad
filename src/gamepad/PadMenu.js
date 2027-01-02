const REPEAT_FIRST_MS = 380;
const REPEAT_MS = 150;
const PUSHED = 0.6;
/** What is on top decides what the gamepad can reach. */
const LAYERS = ['.sheet', '.bar-card:not([hidden])', '.pause:not([hidden])', '.operators', '.game-message', '#app'];
const REACHABLE = 'button:not([disabled]), input:not([disabled])';
const START_WITH = '[data-do=resume], [data-do=play], .is-yes, .bar-friend:not([disabled]), .sheet button, .game-message button';

/**
 * The nearest box in a direction. Straight ahead counts for more than near.
 * @param {{x:number,y:number}} from
 * @param {Array<{x:number,y:number}>} boxes centres
 * @returns {number} index, or -1
 */
export function nextIn(from, boxes, direction) {
  const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
  let best = -1;
  let least = Infinity;
  boxes.forEach((box, index) => {
    const ahead = (box.x - from.x) * dx + (box.y - from.y) * dy;
    const aside = Math.abs((box.x - from.x) * dy) + Math.abs((box.y - from.y) * dx);
    if (ahead < 4) return;
    // Sideways stays in the same row, so holding right never lands rows away.
    if (dx && aside > ahead) return;
    const cost = ahead + aside * 2.2;
    if (cost < least) {
      least = cost;
      best = index;
    }
  });
  return best;
}

/** Moves through the app with a gamepad: d-pad or stick to move, A to choose, B to go back. */
export class PadMenu {
  /** @param {{back:Function, tab:Function, room:Function}} app what B, LB and RB, and the right stick do */
  constructor(app) {
    this.app = app;
    this.holding = null;
  }

  update(pad, now = performance.now()) {
    const layer = document.querySelector(LAYERS.find((selector) => document.querySelector(selector)));
    const isApp = layer.id === 'app';
    if (layer !== this.layer) {
      this.layer = layer;
      this.focus(isApp ? null : layer.querySelector(START_WITH));
    }
    const presses = pad.takePresses();
    const direction = this.direction(pad, now);
    if (direction) this.move(direction);
    if (presses.has('a')) this.choose();
    if (presses.has('b')) this.app.back();
    if (!isApp) return;
    if (presses.has('lb')) this.app.tab(-1);
    if (presses.has('rb')) this.app.tab(1);
    const scroll = Math.sign(Math.trunc(pad.state.right[1] / PUSHED));
    if (scroll && scroll !== this.scrolled) this.app.room(scroll);
    this.scrolled = scroll;
  }

  /** One step when pushed, then repeats while held. */
  direction({ state }, now) {
    const [x, y] = state.left;
    const held = ['up', 'down', 'left', 'right'].find((key) => key in state.amount)
      ?? (Math.max(Math.abs(x), Math.abs(y)) < PUSHED ? null : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down'));
    if (held !== this.holding) {
      this.holding = held;
      this.repeatAt = now + REPEAT_FIRST_MS;
      return held;
    }
    if (!held || now < this.repeatAt) return null;
    this.repeatAt = now + REPEAT_MS;
    return held;
  }

  reachable() {
    return [...this.layer.querySelectorAll(REACHABLE)].map((node) => {
      const box = (node.type === 'radio' ? node.parentElement : node).getBoundingClientRect();
      return { node, x: box.x + box.width / 2, y: box.y + box.height / 2, box };
    }).filter(({ node, x, y, box }) => box.width > 0 && x > 0 && x < window.innerWidth
      // Rooms above and below are reached with the right stick.
      && (!node.closest('.room') || (y > 0 && y < window.innerHeight)));
  }

  move(direction) {
    const choices = this.reachable();
    const now = choices.find(({ node }) => node === this.current);
    if (!now) {
      this.focus((choices.find(({ node }) => node.matches(START_WITH)) ?? choices.find(({ node }) => !node.closest('.tabs')) ?? choices[0])?.node);
      return;
    }
    if (now.node.type === 'range' && (direction === 'left' || direction === 'right')) {
      now.node[direction === 'left' ? 'stepDown' : 'stepUp']();
      now.node.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    // The tabs float over the page, so they come after everything on it.
    const isTab = ({ node }) => Boolean(node.closest('.tabs'));
    for (const group of [choices.filter((choice) => !isTab(choice)), choices.filter(isTab)]) {
      const next = group[nextIn(now, group, direction)];
      if (next) {
        this.focus(next.node);
        return;
      }
    }
  }

  focus(node) {
    this.mark?.classList.remove('pad-focus');
    this.current = node ?? null;
    if (!node) return;
    this.mark = node.closest('.setting') && node.type !== 'radio' ? node.closest('.setting') : node.type === 'radio' ? node.parentElement : node;
    this.mark.classList.add('pad-focus');
    node.focus({ preventScroll: true });
    if (!node.closest('.room')) this.mark.scrollIntoView({ block: 'nearest' });
  }

  choose() {
    if (!this.current?.isConnected) {
      this.move('down');
      return;
    }
    this.current.click();
  }

  /** Takes the marker away during a game or when the gamepad is gone. */
  clear() {
    if (!this.layer) return;
    this.focus(null);
    this.layer = null;
  }
}
