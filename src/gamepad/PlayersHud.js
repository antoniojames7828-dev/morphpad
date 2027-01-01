import './players.css';
import { face } from '../social/face.js';

/** The most players any game can have. Each game sets its own number below this. */
export const MOST_PLAYERS = 10;
const NAMES_SHOW_SECONDS = 6;

/**
 * Who is playing: tiny see-through photos in two rows of five, top left. Only
 * for looking at: touches pass straight through, and it never pops up or
 * makes a sound.
 */
export class PlayersHud {
  constructor({ most = MOST_PLAYERS } = {}) {
    this.most = Math.min(MOST_PLAYERS, Math.max(1, most));
    this.element = document.createElement('div');
    this.element.className = 'players';
    this.grid = document.createElement('div');
    this.grid.className = 'players-grid';
    this.element.append(this.grid);
    this.cells = new Map();
    this.age = 0;
  }

  /** Adds the "Preview" label under sample players. */
  markPreview() {
    const note = document.createElement('div');
    note.className = 'players-note';
    note.textContent = 'Preview players';
    this.element.append(note);
  }

  /** Shows the names again for a few seconds, for example after a pause. */
  showNames() {
    this.age = 0;
    this.element.classList.remove('is-quiet');
  }

  /** @param {Array<{id:string,name:string,photo?:string,color:string,level:number,out:boolean}>} players */
  update(players, seconds) {
    const shown = players.slice(0, this.most);
    const ids = shown.map((player) => player.id).join('\n');
    if (ids !== this.ids) {
      this.ids = ids;
      this.grid.replaceChildren(...shown.map((player) => this.cell(player)));
      this.showNames();
    }
    for (const player of shown) {
      const cell = this.cells.get(player.id);
      const level = player.out ? 0 : Math.round(Math.min(1, player.level) * 5) / 5;
      if (cell.level !== level) {
        cell.level = level;
        cell.node.style.setProperty('--level', level);
        cell.node.classList.toggle('is-talking', level > 0);
      }
      if (cell.out !== player.out) {
        cell.out = player.out;
        cell.node.classList.toggle('is-out', player.out);
      }
    }
    this.age += seconds;
    if (this.age > NAMES_SHOW_SECONDS) this.element.classList.add('is-quiet');
  }

  cell(player) {
    const node = document.createElement('div');
    node.className = 'player';
    const name = document.createElement('span');
    name.className = 'player-name';
    name.textContent = player.name;
    node.append(face(player, 'player-face'), name);
    this.cells.set(player.id, { node, level: 0, out: false });
    return node;
  }
}
