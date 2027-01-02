/** What the phone must draw a frame in to hold 60 FPS, with a little room. */
const FRAME_BUDGET_MS = 15;
const LOWEST_SCALE = 0.65;
/** A game may allow itself to go below that while playing (`lowestScale`). */
const LOWEST_SAVED = 0.5;
const WARM_FRAMES = 4;
const TIMED_FRAMES = 7;
/** A very slow phone has told us enough after this long. */
const LONGEST_TEST_MS = 1500;
const COMPILE_WAIT_MS = 6000;
const KEY = 'morphpad.quality';

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
};

/** How this game ran last time on this phone, or null. A new version is measured again. */
export function savedQuality({ id, version }) {
  const saved = read()[id];
  if (saved?.version !== version || !(saved.scale >= LOWEST_SAVED && saved.scale <= 1)) return null;
  return { scale: saved.scale, simple: saved.simple === true, lightest: saved.lightest === true };
}

export function rememberQuality({ id, version }, { scale, simple, lightest = false }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: { version, scale, simple, lightest } }));
  } catch {
    // Storage is full or blocked: the phone is simply measured again next time.
  }
}

/**
 * The sharpness a phone can hold, from the time one frame takes at full size.
 * `simple` means that even the lowest sharpness would be too slow.
 */
export function pickQuality(frameMs, lowest = LOWEST_SCALE) {
  const wanted = Math.sqrt(FRAME_BUDGET_MS / Math.max(1, frameMs));
  const scale = Math.max(lowest, Math.min(1, Math.round(wanted * 20) / 20));
  return { scale, simple: wanted < lowest - 0.03 };
}

/**
 * Draws everything once behind the loading text, hidden effects included, so
 * the graphics chip has every surface and shader ready before play starts.
 */
export async function warmUp(renderer, scene, camera) {
  const changed = [];
  scene.traverse((object) => {
    // A hidden light is off on purpose; switching it on would prepare the wrong shaders.
    if (object.isLight) return;
    changed.push([object, object.visible, object.frustumCulled]);
    object.visible = true;
    object.frustumCulled = false;
  });
  let timer;
  await Promise.race([
    renderer.compileAsync(scene, camera).catch(() => {}),
    new Promise((resolve) => { timer = setTimeout(resolve, COMPILE_WAIT_MS); }),
  ]);
  clearTimeout(timer);
  return () => {
    renderer.render(scene, camera);
    for (const [object, visible, culled] of changed) {
      object.visible = visible;
      object.frustumCulled = culled;
    }
  };
}

/** Milliseconds one frame really takes, waiting for the graphics chip each time. */
export function timeFrames(renderer, draw) {
  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  const times = [];
  const began = performance.now();
  for (let i = 0; i < WARM_FRAMES + TIMED_FRAMES; i += 1) {
    const start = performance.now();
    draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const end = performance.now();
    if (i >= WARM_FRAMES || end - began > LONGEST_TEST_MS) times.push(end - start);
    if (end - began > LONGEST_TEST_MS) break;
  }
  return times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
}
