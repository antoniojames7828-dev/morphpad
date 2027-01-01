import { personById } from './people.js';

const CAST = ['preview-1', 'p-bram', 'p-lumi', 'p-yuki', 'preview-4', 'p-teo', 'p-hugo', 'p-ines', 'p-dario'];

/**
 * Nine made-up players beside you, for the test screens. They take turns
 * "talking" and now and then one is out, so every state can be seen.
 */
export class SamplePlayers {
  constructor() {
    this.list = [
      { id: 'me', name: 'You', color: '#0e8fa3', photo: null, level: 0, out: false },
      ...CAST.map((id) => ({ ...personById(id), level: 0, out: false })),
    ];
  }

  /** @param {number} time seconds since the game began */
  update(time) {
    const talker = 1 + (Math.floor(time / 2.6) * 4) % CAST.length;
    const outOne = 1 + (Math.floor(time / 9) * 2 + 5) % CAST.length;
    this.list.forEach((player, index) => {
      player.out = index === outOne || index === 7;
      const talking = index === talker && !player.out && time % 2.6 > 0.4;
      player.level = talking ? 0.55 + 0.45 * Math.abs(Math.sin(time * 9)) : 0;
    });
    return this.list;
  }
}
