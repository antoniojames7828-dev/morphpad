import { POST, RETURN, ROUND } from './map.js';

const WALK = 1.5;
const RUN = 3.7;
const LIES_FOR = 4.5;
const SPACE = 1.15;
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);
const shortest = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** What the soldier on watch does: his round, how he takes a hit, how he falls and comes back. Draws nothing. */
export class Patrol {
  constructor() {
    this.x = POST.x;
    this.z = POST.z;
    this.turn = POST.turn;
    this.health = 100;
    this.speed = 0;
    this.stop = 0;
    this.wait = ROUND[0].wait;
    this.dead = false;
    this.lies = 0;
    this.startled = 0;
  }

  get low() {
    return !this.dead && this.wait > 0 && ROUND[this.stop].crouch === true;
  }

  /** @returns {boolean} whether this shot brought him down */
  hit(head) {
    if (this.dead) return false;
    this.health -= head ? 60 : 20;
    this.startled = 2.5;
    if (this.health > 0) return false;
    this.health = 0;
    this.dead = true;
    this.lies = 0;
    this.speed = 0;
    return true;
  }

  /** @returns {boolean} whether he has just come back */
  update(seconds, player) {
    if (this.dead) {
      this.lies += seconds;
      if (this.lies < LIES_FOR) return false;
      Object.assign(this, { dead: false, health: 100, x: RETURN.x, z: RETURN.z, turn: Math.PI, stop: 1, wait: 0, returning: true, startled: 0 });
      return true;
    }
    this.startled = Math.max(0, this.startled - seconds);
    const dx = player.x - this.x;
    const dz = player.z - this.z;
    const near = Math.hypot(dx, dz);
    const toPlayer = Math.atan2(dx, dz);
    const goal = ROUND[this.stop];
    const way = Math.atan2(goal.x - this.x, goal.z - this.z);
    const left = Math.hypot(goal.x - this.x, goal.z - this.z);
    const blocked = near < SPACE && Math.abs(shortest(toPlayer - way)) < 1.1;
    let pace = 0;
    let facing = null;
    if (this.startled > 0) facing = toPlayer;
    else if (this.wait > 0) {
      this.wait -= seconds;
      if (near < 9 && Math.abs(shortest(toPlayer - this.turn)) > 0.9) facing = toPlayer;
      if (this.wait <= 0) this.stop = (this.stop + 1) % ROUND.length;
    } else if (left < 0.12) {
      this.wait = goal.wait;
      this.returning = false;
    } else if (!blocked) {
      facing = way;
      // He turns first, then goes.
      const ready = Math.max(0, 1 - Math.abs(shortest(way - this.turn)) * 1.2);
      pace = (goal.run || this.returning ? RUN : WALK) * ready * Math.min(1, 0.25 + left * 0.9);
    }
    if (facing !== null) this.turn += shortest(facing - this.turn) * ease(5, seconds);
    this.speed += (pace - this.speed) * ease(7, seconds);
    const step = Math.min(left, this.speed * seconds);
    if (left > 0.001 && this.wait <= 0) {
      this.x += Math.sin(way) * step;
      this.z += Math.cos(way) * step;
    }
    return false;
  }
}
