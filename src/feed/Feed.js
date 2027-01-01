import './feed.css';
import { LOGO } from '../app/logo.js';
import { PREVIEW_ROOMS } from './previewRooms.js';
import { RoomView } from './RoomView.js';
import { Composer } from './Composer.js';
import { closeSheet } from './Sheet.js';

/** Time a room must stay still before its live picture starts. */
const SETTLE_MS = 140;

/** The Home feed: swipe up and down between full-screen rooms. */
export class Feed {
  constructor(rooms = PREVIEW_ROOMS) {
    this.index = 0;
    this.running = false;
    this.composer = new Composer();
    this.element = document.createElement('div');
    this.element.className = 'feed';
    this.element.innerHTML = `<div class="feed-rooms" tabindex="-1"></div><div class="feed-brand">${LOGO}</div>`;
    this.scroller = this.element.firstElementChild;
    this.views = rooms.map((room) => new RoomView(room, { onCompose: (view) => this.composer.open(view) }));
    this.scroller.append(...this.views.map((view) => view.element));
    this.element.append(this.composer.element);
    this.scroller.addEventListener('scroll', () => this.scrolled(), { passive: true });
    this.observer = new ResizeObserver(() => this.measure());
    this.onVisibility = () => this.updateLive();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  get room() {
    return this.views[this.index];
  }

  /** Shows the feed inside `parent` and starts the current room. */
  start(parent) {
    parent.replaceChildren(this.element);
    this.observer.observe(this.element);
    this.running = true;
    this.measure();
    this.updateLive();
  }

  stop() {
    this.running = false;
    this.observer.disconnect();
    this.composer.close();
    closeSheet();
    this.updateLive();
  }

  /** The keyboard shrinks the page; rooms keep their size so nothing jumps. */
  measure() {
    const height = this.element.clientHeight;
    if (!height || (this.composer.isOpen && height < this.height)) return;
    this.height = height;
    this.element.style.setProperty('--room', `${height}px`);
    this.scroller.scrollTop = this.index * height;
    this.stage?.resize(this.element.clientWidth, height);
  }

  scrolled() {
    if (!this.running) return;
    this.stage?.hold(true);
    clearTimeout(this.settle);
    this.settle = setTimeout(() => {
      const index = Math.max(0, Math.min(this.views.length - 1, Math.round(this.scroller.scrollTop / this.height)));
      if (index !== this.index) {
        this.room.leave();
        this.index = index;
      }
      this.updateLive();
    }, SETTLE_MS);
  }

  /** One room at most is alive: the one on screen, while the app is open. */
  updateLive() {
    const live = this.running && !document.hidden;
    if (!live) {
      this.room.leave();
      this.stage?.hold(true);
      return;
    }
    this.room.enter();
    this.showPicture();
  }

  async showPicture() {
    const view = this.room;
    if (!this.stagePromise) {
      // The still picture is already on screen, so 3D can load after it.
      this.stagePromise = import('./stage/Stage.js').then(({ Stage }) => new Stage());
      this.stagePromise.then((stage) => { this.stage = stage; }, (error) => console.error('Live pictures are off', error));
    }
    const { stagePromise } = this;
    try {
      const stage = await stagePromise;
      if (view !== this.room || !this.running || document.hidden || stagePromise !== this.stagePromise) return;
      stage.resize(this.element.clientWidth, this.height);
      await stage.show(view.room.scene, view.stage);
    } catch {
      // No 3D on this phone: the still picture stays.
    }
  }

  /** Frees the 3D memory while a game has the screen. */
  release() {
    this.stop();
    const { stagePromise } = this;
    this.stagePromise = null;
    this.stage = null;
    stagePromise?.then((stage) => stage.destroy(), () => {});
  }

  /** @returns {boolean} whether back closed something */
  back() {
    return closeSheet() || this.composer.close();
  }
}
