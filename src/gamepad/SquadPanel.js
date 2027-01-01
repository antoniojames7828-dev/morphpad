import { ICONS } from './icons.js';

const BARS = 30;

/**
 * Who is in the squad, with a voice waveform each. `level` is 0..1 from that
 * person's microphone; null means voice is not connected, drawn as a flat line.
 */
export class SquadPanel {
  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'gp-squad';
    this.rows = new Map();
    this.levels = new Map();
  }

  /** @param {Array<{id:string,name:string,note?:string,level:number|null}>} members */
  set(members) {
    const ids = new Set(members.map((member) => member.id));
    for (const [id, row] of this.rows) {
      if (ids.has(id)) continue;
      row.element.remove();
      this.rows.delete(id);
      this.levels.delete(id);
    }
    for (const member of members) {
      const row = this.rows.get(member.id) ?? this.addRow(member.id);
      const text = member.note ? `${member.name} · ${member.note}` : member.name;
      if (row.name.textContent !== text) row.name.textContent = text;
      this.levels.set(member.id, member.level);
    }
  }

  addRow(id) {
    const element = document.createElement('div');
    element.className = 'gp-squad-row';
    const wave = document.createElement('span');
    wave.className = 'gp-wave';
    const bars = Array.from({ length: BARS }, () => wave.appendChild(document.createElement('i')));
    const name = document.createElement('span');
    name.className = 'gp-squad-name';
    const face = document.createElement('span');
    face.className = 'gp-squad-face';
    face.innerHTML = ICONS.person;
    element.append(face, name, wave);
    this.element.append(element);
    const row = { element, name, bars };
    this.rows.set(id, row);
    return row;
  }

  animate(time) {
    for (const [id, row] of this.rows) {
      const level = this.levels.get(id);
      row.element.classList.toggle('is-talking', level > 0.05);
      row.bars.forEach((bar, index) => {
        const ripple = 0.5 + 0.3 * Math.sin(time * 11 + index * 1.7) + 0.2 * Math.sin(time * 17 - index * 2.9);
        const next = level ? Math.max(0.12, Math.min(1, level * ripple)).toFixed(2) : '0.12';
        if (bar.dataset.h !== next) {
          bar.dataset.h = next;
          bar.style.transform = `scaleY(${next})`;
        }
      });
    }
  }
}
