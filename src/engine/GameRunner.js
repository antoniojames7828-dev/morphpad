import { controllerFor } from '../gamepad/index.js';
import { SampleSession, SoloSession } from '../social/SampleSession.js';
import { DynamicResolution } from './DynamicResolution.js';
import { pickQuality, rememberQuality, savedQuality } from './quality.js';
import { enterGameScreen, leaveGameScreen } from '../app/gameScreen.js';
import { vibrate } from '../app/haptics.js';
import { settings } from '../app/settings.js';
import { settingsForm } from '../app/settingsForm.js';
import { padHelp } from '../app/padHelp.js';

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
    if (this.manifest.title) this.showTitle(this.manifest.title);
    parent.append(this.element);
    const Controller = controllerFor(this.manifest.controls);
    if (!Controller) {
      this.fail('This game needs a newer version of MorphPad. Update the app, then try again.');
      return;
    }
    await enterGameScreen(this.manifest.orientation);
    const saved = savedQuality(this.manifest);
    try {
      const { create } = await this.manifest.load();
      if (this.closed) return;
      const most = this.manifest.maxPlayers;
      this.session = this.manifest.samplePlayers ? new SampleSession({ most }) : new SoloSession({ most });
      this.pad = new Controller({ session: this.session, onMenu: () => this.pause(), haptics: vibrate, settings, maxPlayers: most });
      if (this.manifest.samplePlayers) this.pad.players.markPreview();
      this.element.append(this.pad.element);
      this.game = await create({
        canvas: this.element.querySelector('canvas'),
        overlay: this.pad.element,
        haptics: vibrate,
        settings,
        simple: saved?.simple ?? false,
        onLeave: () => this.close(),
      });
      if (!this.closed) {
        this.resolution = new DynamicResolution({ min: this.game.lowestScale, scale: saved?.scale });
        this.resize();
        await this.prepare(saved);
      }
    } catch (error) {
      console.error(error);
      this.game?.destroy();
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
    this.abort = new AbortController();
    const { signal } = this.abort;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.element);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, { signal });
    this.element.querySelector('canvas').addEventListener('webglcontextlost', () => { this.stopLoop(); this.fail(); }, { signal });
    this.clock = 0;
    this.resize();
    this.run();
  }

  /**
   * Gets every surface ready and, the first time, measures the phone. So play
   * starts at the quality this phone can hold instead of finding it while playing.
   */
  async prepare(saved) {
    const { game, resolution } = this;
    if (saved?.lightest) game.lighten?.();
    await game.prepare?.();
    if (saved || !game.measure || this.closed) return;
    let quality = pickQuality(game.measure());
    if (quality.simple && game.simplify) {
      game.simplify();
      await game.prepare?.();
      if (this.closed) return;
      quality = pickQuality(game.measure(), game.lowestScale);
      if (quality.simple) game.lighten?.();
    }
    resolution.scale = quality.scale;
    this.resize();
  }

  /** The game's own title picture while it loads. */
  showTitle(picture) {
    this.message.classList.add('game-title');
    this.message.style.setProperty('--title', `url("${picture}")`);
    this.message.innerHTML = '<div class="game-title-picture"></div><p>Loading</p><div class="game-title-line"></div>';
  }

  /** After a few seconds of play, keeps what worked for next time. */
  rememberSpeed() {
    if (this.clock > 8) rememberQuality(this.manifest, { scale: this.resolution.scale, simple: this.game.simple === true, lightest: this.game.lightest === true });
  }

  fail(text = 'The 3D picture could not start. Update "Android System WebView" in the Play Store, then try again.') {
    this.message.className = 'game-message';
    this.message.replaceChildren();
    this.message.textContent = text;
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
    this.menu.innerHTML = `<div class="pause-card"><h2>Paused</h2><div class="pause-settings"></div><div class="pause-pad"></div>
      <div class="pause-actions"><button class="button" data-do="resume">Resume</button>
      <button class="button button-quiet" data-do="exit">Leave game</button></div></div>`;
    this.menu.querySelector('.pause-settings').append(settingsForm(this.manifest.controls, this.manifest.ownBody));
    this.menu.querySelector('[data-do=resume]').addEventListener('click', () => this.resume());
    this.menu.querySelector('[data-do=exit]').addEventListener('click', () => this.close());
    this.padHelp = padHelp(this.menu.querySelector('.pause-pad'), this.manifest.controls);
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
      const hud = this.game.frame(Math.min(seconds, MAX_STEP), this.pad.read(seconds), {
        fps: this.resolution.fps,
        scale: this.resolution.scale,
        elapsed: seconds,
      });
      this.pad.show(hud);
      this.showPlayers(seconds);
    };
    this.request = requestAnimationFrame(tick);
  }

  /** Who is playing, in every game: sample players for now, real ones later. */
  showPlayers(seconds) {
    this.clock += seconds;
    this.session.update(this.clock);
    const { players } = this.pad;
    players.element.classList.toggle('is-hidden', !settings.showPlayers || this.session.players.length === 0);
    if (settings.showPlayers) players.update(this.session.players, seconds);
  }

  stopLoop() {
    cancelAnimationFrame(this.request);
  }

  pause() {
    if (this.paused || !this.menu || this.closed || this.game.choosing) return;
    this.paused = true;
    this.stopLoop();
    this.game.pause?.();
    this.rememberSpeed();
    this.pad.releaseAll();
    this.pad.bar.close();
    this.menu.hidden = false;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.menu.hidden = true;
    this.pad.players.showNames();
    this.run();
  }

  /** Whether a gamepad's buttons go to the game, and not to a menu. */
  get playing() {
    return Boolean(this.menu) && !this.paused && !this.closed && !this.pad.bar.open && !this.game.choosing;
  }

  /** The gamepad's Start pauses or resumes; View opens a request to join. */
  system(key) {
    if (!this.menu || this.game.choosing) return;
    if (key === 'start') {
      if (this.paused) this.resume();
      else this.pause();
    } else if (!this.paused) this.pad.bar.toggle('request');
  }

  /** Android's back button: pause first, so a stray swipe never ends a game. */
  back() {
    if (!this.menu) this.close();
    else if (this.paused) this.resume();
    else if (this.game.choosing) this.close();
    else if (!this.pad.bar.close()) this.pause();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.stopLoop();
    if (this.menu && !this.paused) this.rememberSpeed();
    this.abort?.abort();
    this.observer?.disconnect();
    this.padHelp?.stop();
    // While it is still loading, start() cleans the game up when it gets there.
    if (this.menu) this.game?.destroy();
    this.pad?.destroy();
    this.element.remove();
    leaveGameScreen();
    this.onExit();
  }
}
