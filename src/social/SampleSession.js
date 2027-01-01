import { personById } from './people.js';
import { friends } from './friends.js';

const CAST = ['preview-1', 'p-bram', 'p-lumi', 'p-yuki', 'preview-4', 'p-teo', 'p-hugo', 'p-ines'];
const ASKS = 'p-oren';
const ASK_AFTER_SECONDS = 7;

/**
 * A made-up game session for the test screens: nine players who take turns
 * "talking", and one more who asks the host to join and makes it ten. Real
 * sessions from the server will have the same shape.
 */
export class SampleSession {
  constructor({ most = 10 } = {}) {
    this.most = most;
    this.players = [
      { id: 'me', name: 'You', color: '#0e8fa3', photo: null, level: 0, out: false },
      ...CAST.map((id) => this.player(id)),
    ].slice(0, most);
    this.request = null;
    this.joined = null;
    this.voice = 'Voice: preview';
    this.invited = new Set();
    this.friends = friends;
  }

  player(id) {
    return { ...personById(id), level: 0, out: false };
  }

  /** @param {number} time seconds since the game began */
  update(time) {
    if (!this.asked && time > ASK_AFTER_SECONDS) {
      this.asked = true;
      this.request = personById(ASKS);
    }
    const talker = 1 + (Math.floor(time / 2.6) * 4) % CAST.length;
    const outOne = 1 + (Math.floor(time / 9) * 2 + 5) % CAST.length;
    this.players.forEach((player, index) => {
      player.out = index === outOne || index === 7;
      const talking = index === talker && !player.out && time % 2.6 > 0.4;
      player.level = talking ? 0.55 + 0.45 * Math.abs(Math.sin(time * 9)) : 0;
    });
  }

  /** Only the host's yes lets someone in, and never past the game's maximum. */
  accept() {
    if (!this.request || this.players.length >= this.most) return false;
    this.joined = this.request;
    this.players.push(this.player(this.request.id));
    this.request = null;
    return true;
  }

  decline() {
    this.request = null;
  }

  invite(id) {
    this.invited.add(id);
  }
}

/** Playing alone: nobody else, and nothing made up. */
export class SoloSession {
  constructor({ most = 1 } = {}) {
    Object.assign(this, { most, players: [], request: null, joined: null, voice: 'Voice: off', invited: new Set(), friends });
  }

  update() {}

  invite(id) {
    this.invited.add(id);
  }
}
