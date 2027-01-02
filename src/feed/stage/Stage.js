import * as THREE from 'three';
import { DynamicResolution } from '../../engine/DynamicResolution.js';
import { RuinScene } from './RuinScene.js';
import { StreetScene } from './StreetScene.js';

/** Enough detail for a phone held in the hand, without heating it up. */
const MOST_PIXELS_PER_DOT = 1.5;
const FRAME_SECONDS = 1 / 30;
const KINDS = { ruin: RuinScene, street: StreetScene };

const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

/**
 * Draws the room on screen. There is one 3D canvas for the whole feed: it
 * moves into whichever room is showing, and the others keep a still picture.
 */
export class Stage {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'default' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.resolution = new DynamicResolution({ lowFps: 25, goodFps: 28.5 });
    this.scenes = new Map();
    this.held = true;
    this.width = 1;
    this.height = 1;
    this.canvas.addEventListener('webglcontextlost', () => this.hold(true));
  }

  resize(width, height) {
    if (!width || !height || (width === this.width && height === this.height)) return;
    this.width = width;
    this.height = height;
    this.applySize();
  }

  applySize() {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOST_PIXELS_PER_DOT) * this.resolution.scale);
    this.renderer.setSize(this.width, this.height, false);
    for (const scene of this.scenes.values()) scene.resize(this.width / this.height);
  }

  /** @param {{kind:string, view:number}} request what to draw
   *  @param {HTMLElement} parent the room it belongs to */
  async show({ kind, view }, parent) {
    const ticket = Symbol(kind);
    this.ticket = ticket;
    if (this.canvas.parentElement === parent && this.current) {
      // Asked again while the first picture was still coming: show it now.
      this.canvas.classList.add('is-live');
      this.hold(false);
      return;
    }
    this.hold(true);
    this.canvas.classList.remove('is-live');
    if (!this.scenes.has(kind)) {
      // Lets the swipe finish on screen before the heavy work.
      await nextFrame();
      if (this.ticket !== ticket || this.destroyed) return;
      this.scenes.set(kind, new KINDS[kind](this.renderer));
    }
    this.current = this.scenes.get(kind);
    this.current.choose(view);
    this.current.resize(this.width / this.height);
    parent.append(this.canvas);
    this.renderer.toneMappingExposure = this.current.exposure;
    this.renderer.shadowMap.needsUpdate = true;
    this.current.update(FRAME_SECONDS);
    this.renderer.render(this.current.scene, this.current.camera);
    await nextFrame();
    if (this.ticket !== ticket || this.destroyed) return;
    this.canvas.classList.add('is-live');
    this.hold(false);
  }

  /** Stops or restarts drawing; the last picture stays visible. */
  hold(held) {
    if (this.held === held) return;
    this.held = held;
    cancelAnimationFrame(this.request);
    if (held) return;
    let last = performance.now();
    const tick = (now) => {
      this.request = requestAnimationFrame(tick);
      const seconds = (now - last) / 1000;
      // Skip until a 30th of a second has passed (less a little, for uneven clocks).
      if (seconds < FRAME_SECONDS - 0.004) return;
      last = now;
      if (this.resolution.update(seconds)) this.applySize();
      this.current.update(Math.min(0.06, seconds));
      this.renderer.render(this.current.scene, this.current.camera);
    };
    this.request = requestAnimationFrame(tick);
  }

  destroy() {
    this.destroyed = true;
    this.hold(true);
    for (const scene of this.scenes.values()) scene.destroy();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
