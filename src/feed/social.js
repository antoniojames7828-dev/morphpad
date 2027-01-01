const KEY = 'morphpad.social';

/**
 * What this person did in preview rooms, kept on this phone only. Step 3
 * replaces the inside of this class with calls to the server; the screens that
 * use it stay the same.
 */
export class Social {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.followed = new Set();
    this.blocked = new Set();
    try {
      const saved = JSON.parse(storage.getItem(KEY)) ?? {};
      for (const name of ['followed', 'blocked']) {
        if (Array.isArray(saved[name])) this[name] = new Set(saved[name].filter((entry) => typeof entry === 'string'));
      }
    } catch {
      // Nothing saved, or storage is blocked: start fresh.
    }
  }

  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify({ followed: [...this.followed], blocked: [...this.blocked] }));
    } catch {
      // Still holds until the app closes.
    }
  }

  isFollowing(roomId) {
    return this.followed.has(roomId);
  }

  /** @returns {boolean} whether the person now follows this host */
  toggleFollow(roomId) {
    if (!this.followed.delete(roomId)) this.followed.add(roomId);
    this.save();
    return this.followed.has(roomId);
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

export const social = new Social();
