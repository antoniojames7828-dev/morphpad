import { FEED_ICONS } from './icons.js';

export const LONGEST_MESSAGE = 150;

/** Tidies what was typed; returns '' when there is nothing to send. */
export function cleanMessage(text) {
  return text.replace(/\s+/g, ' ').trim().slice(0, LONGEST_MESSAGE);
}

/** The typing bar. It sits above the keyboard while the room stays still. */
export class Composer {
  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'composer';
    this.element.hidden = true;
    this.element.innerHTML = `<div class="composer-space"></div><form class="composer-bar">
      <input type="text" maxlength="${LONGEST_MESSAGE}" placeholder="Say something" aria-label="Your message" enterkeyhint="send" autocomplete="off" />
      <button aria-label="Send">${FEED_ICONS.send}</button></form>`;
    this.input = this.element.querySelector('input');
    this.element.querySelector('.composer-space').addEventListener('pointerdown', (event) => { event.preventDefault(); this.close(); });
    this.element.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const text = cleanMessage(this.input.value);
      if (text) this.room?.say('You', text, { own: true });
      this.input.value = '';
      this.close();
    });
  }

  get isOpen() {
    return !this.element.hidden;
  }

  open(room) {
    this.room = room;
    this.element.hidden = false;
    this.input.focus({ preventScroll: true });
  }

  /** @returns {boolean} whether it was open */
  close() {
    if (!this.isOpen) return false;
    this.input.blur();
    this.element.hidden = true;
    return true;
  }
}
