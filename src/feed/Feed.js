import './feed.css';
import { LOGO } from '../app/logo.js';
import { PREVIEW_ROOMS } from './previewRooms.js';
import { RoomView } from './RoomView.js';
import { Composer } from './Composer.js';
import { closeSheet } from './Sheet.js';
import { social } from './social.js';

/** Time a room must stay still before its live picture starts. */
const SETTLE_MS = 140;
/** Past this part of a room, a swipe counts as meant. */
const SWIPED = 0.08;

/** The Home feed: swipe up and down between full-screen rooms. */
export class Feed {
  constructor(rooms = PREVIEW_ROOMS) {
    this.index = 0;
    this.running = false;
    this.composer = new Composer();
    this.element = document.createElement('div');
    this.element.className = 'feed';
    this.element.innerHTML = `<div class="feed-rooms" tabindex="-1"></div>
      <div class="feed-empty" hidden><h1>No rooms here yet</h1><p>Follow a host in For you, and their rooms show up here.</p><button class="button">Go to For you</button></div>
      <div class="feed-top"><div class="feed-brand">${LOGO}<b>MorphPad</b></div>
        <div class="feed-modes" role="tablist"><button role="tab" data-mode="following">Following</button><button role="tab" data-mode="all">For you</button></div></div>`;
    this.scroller = this.element.firstElementChild;
    this.empty = this.element.querySelector('.feed-empty');
    this.empty.querySelector('button').addEventListener('click', () => this.setMode('all'));
    for (const button of this.element.querySelectorAll('[data-mode]')) button.addEventListener('click', () => this.setMode(button.dataset.mode));
    this.everyRoom = rooms.map((room) => new RoomView(room, { onCompose: (view) => this.composer.open(view) }));
    this.places = { all: 0, following: 0 };
    this.choose('all');
    this.element.append(this.composer.element);
    this.scroller.addEventListener('scroll', () => this.scrolled(), { passive: true });
    this.observer = new ResizeObserver(() => this.measure());
    this.onVisibility = () => this.updateLive();
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Fills the feed with every room, or only the rooms of people you follow. */
  choose(mode) {
    this.mode = mode;
    this.views = mode === 'all' ? this.everyRoom : this.everyRoom.filter((view) => social.isFollowing(view.room.id));
    this.index = Math.max(0, Math.min(this.views.length - 1, this.places[mode]));
    this.scroller.replaceChildren(...this.views.map((view) => view.element));
    this.empty.hidden = this.views.length > 0;
    for (const button of this.element.querySelectorAll('[data-mode]')) button.setAttribute('aria-selected', button.dataset.mode === mode);
  }

  setMode(mode) {
    clearTimeout(this.settle);
    this.settling = false;
    this.room?.leave();
    this.stage?.hold(true);
    this.places[this.mode] = this.index;
    this.choose(mode);
    this.measure();
    this.updateLive();
  }

  get room() {
    return this.views[this.index];
  }

  /** Shows the feed inside `parent` and starts the current room. */
  start(parent) {
    parent.replaceChildren(this.element);
    // Who you follow may have changed in the Inbox.
    if (this.mode === 'following') this.choose('following');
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
    // Android's bars can slide away in the middle of a swipe. Finish that swipe
    // rather than jump back to the room the viewer was leaving.
    const moved = this.settling && this.height ? this.scroller.scrollTop / this.height - this.index : 0;
    const rooms = Math.abs(moved) < SWIPED ? 0 : Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved)));
    this.height = height;
    this.element.style.setProperty('--room', `${height}px`);
    this.scroller.scrollTop = (this.index + rooms) * height;
    this.stage?.resize(this.element.clientWidth, height);
  }

  /** One room up or down, for a gamepad. */
  step(by) {
    const index = Math.max(0, Math.min(this.views.length - 1, this.index + by));
    this.scroller.scrollTo({ top: index * this.height, behavior: 'smooth' });
  }

  scrolled() {
    if (!this.running || !this.room) return;
    this.stage?.hold(true);
    clearTimeout(this.settle);
    this.settling = true;
    this.settle = setTimeout(() => {
      this.settling = false;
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
    if (!live || !this.room) {
      this.room?.leave();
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
      if (view !== this.room || !view || !this.running || document.hidden || stagePromise !== this.stagePromise) return;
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
