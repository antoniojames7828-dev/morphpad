import { STARTING_FOLLOWS } from '../social/people.js';

const KEY = 'morphpad.social';

/**
 * Who you follow and block, kept on this phone only. The server step
 * replaces the inside of this class with calls to the server; the screens that
 * use it stay the same.
 */
export class Social {
  /** @param {string[]} friends people followed from the start, the first time only */
  constructor(storage = globalThis.localStorage, friends = []) {
    this.storage = storage;
    this.followed = new Set(friends);
    this.blocked = new Set();
    try {
      const saved = JSON.parse(storage.getItem(KEY)) ?? {};
      for (const name of ['followed', 'blocked']) {
        if (Array.isArray(saved[name])) this[name] = new Set(saved[name].filter((entry) => typeof entry === 'string'));
      }
      // Saved by a version from before the Inbox: add the starting friends once.
      if (!saved.friendsAdded) for (const id of friends) this.followed.add(id);
    } catch {
      // Nothing saved, or storage is blocked: start fresh.
    }
  }

  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify({ friendsAdded: true, followed: [...this.followed], blocked: [...this.blocked] }));
    } catch {
      // Still holds until the app closes.
    }
  }

  isFollowing(personId) {
    return this.followed.has(personId);
  }

  /** @returns {boolean} whether you now follow this person */
  toggleFollow(personId) {
    if (!this.followed.delete(personId)) this.followed.add(personId);
    this.save();
    return this.followed.has(personId);
  }

  isBlocked(name) {
    return this.blocked.has(name);
  }

  block(name) {
    this.blocked.add(name);
    this.save();
  }

  unblock(name) {
    this.blocked.delete(name);
    this.save();
  }
}

export const social = new Social(globalThis.localStorage, STARTING_FOLLOWS);
