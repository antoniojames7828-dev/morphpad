import { Gamepad } from '../gamepad/index.js';
import { DynamicResolution } from './DynamicResolution.js';
import { enterGameScreen, leaveGameScreen } from '../app/gameScreen.js';
import { vibrate } from '../app/haptics.js';
import { settings } from '../app/settings.js';
import { settingsForm } from '../app/settingsForm.js';

/** Longest step a game sees, so a hiccup cannot throw players through walls. */
const MAX_STEP = 0.05;

/** Opens one game full screen with the gamepad, runs it, and cleans up after. */
export class GameRunner {
  constructor(manifest, { onExit }) {
    this.manifest = manifest;
    this.onExit = onExit;
    this.paused = false;
    this.closed = false;
  }

  async start(parent) {
    this.element = document.createElement('section');
    this.element.className = 'game';
    this.element.innerHTML = `<canvas></canvas>
      <div class="game-message" role="status">Loading ${this.manifest.name}</div>`;
    this.message = this.element.querySelector('.game-message');
    parent.append(this.element);
    await enterGameScreen(this.manifest.orientation);
    try {
      const { create } = await this.manifest.load();
      if (this.closed) return;
      this.pad = new Gamepad({ onMenu: () => this.pause(), haptics: vibrate });
      this.element.append(this.pad.element);
      this.game = await create({
        canvas: this.element.querySelector('canvas'),
        overlay: this.pad.element,
        haptics: vibrate,
        settings,
      });
    } catch (error) {
      console.error(error);
      this.pad?.destroy();
      this.fail();
      return;
    }
    if (this.closed) {
      this.game.destroy();
      return;
    }
    this.message.remove();
    this.buildPauseMenu();
    this.element.insertAdjacentHTML('beforeend', '<div class="game-turn">Turn your phone sideways to play</div>');
    this.element.classList.add(`wants-${this.manifest.orientation}`);
    this.resolution = new DynamicResolution();
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.element);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, { signal });
    this.element.querySelector('canvas').addEventListener('webglcontextlost', () => { this.stopLoop(); this.fail(); }, { signal });
    this.resize();
    this.run();
  }

  fail() {
    this.message.className = 'game-message';
    this.message.textContent = 'The 3D picture could not start. Update "Android System WebView" in the Play Store, then try again.';
    const back = document.createElement('button');
    back.className = 'button';
    back.textContent = 'Back to games';
    back.addEventListener('click', () => this.close());
    this.message.append(back);
    this.element.append(this.message);
  }

  buildPauseMenu() {
    this.menu = document.createElement('div');
    this.menu.className = 'pause';
    this.menu.hidden = true;
    this.menu.innerHTML = `<div class="pause-card"><h2>Paused</h2><div class="pause-settings"></div>
      <div class="pause-actions"><button class="button" data-do="resume">Resume</button>
      <button class="button button-quiet" data-do="exit">Leave game</button></div></div>`;
    this.menu.querySelector('.pause-settings').append(settingsForm());
    this.menu.querySelector('[data-do=resume]').addEventListener('click', () => this.resume());
    this.menu.querySelector('[data-do=exit]').addEventListener('click', () => this.close());
    this.element.append(this.menu);
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.element;
    if (!width || !height) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2) * this.resolution.scale;
    this.game.resize(width, height, pixelRatio);
    this.pad.resize();
  }

  run() {
    let last = performance.now();
    const tick = (now) => {
      this.request = requestAnimationFrame(tick);
      const seconds = Math.max(0, (now - last) / 1000);
      last = now;
      if (this.resolution.update(seconds)) this.resize();
      const hud = this.game.frame(Math.min(seconds, MAX_STEP), this.pad.read(), {
        fps: this.resolution.fps,
        scale: this.resolution.scale,
        elapsed: seconds,
      });
      this.pad.show(hud);
    };
    this.request = requestAnimationFrame(tick);
  }

  stopLoop() {
    cancelAnimationFrame(this.request);
  }

  pause() {
    if (this.paused || !this.menu || this.closed) return;
    this.paused = true;
    this.stopLoop();
    this.pad.releaseAll();
    this.menu.hidden = false;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.menu.hidden = true;
    this.run();
  }

  /** Android's back button: pause first, so a stray swipe never ends a game. */
  back() {
    if (!this.menu) this.close();
    else if (this.paused) this.resume();
    else this.pause();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.stopLoop();
    this.abort?.abort();
    this.observer?.disconnect();
    this.game?.destroy();
    this.pad?.destroy();
    this.element.remove();
    leaveGameScreen();
    this.onExit();
  }
}
