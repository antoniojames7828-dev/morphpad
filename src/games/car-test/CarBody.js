const GAS = 15;
const TOP_SPEED = 50;
const BOOST_GAS = 30;
const BOOST_TOP = 68;
const BRAKE = 30;
const REVERSE_TOP = 9;
const ROLLING = 2.2;
const GRIP = 7.5;
const DRIFT_GRIP = 1.5;
const BOOST_SECONDS = 2.6;
const BOOST_REFILL_SECONDS = 9;

const towards = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));

/**
 * How the car moves: arcade driving that slides sideways only when asked.
 * Heading 0 faces +z; x is to the left of that. Speeds are metres a second.
 */
export class CarBody {
  constructor({ x = 0, z = 0, heading = 0 } = {}) {
    Object.assign(this, { x, z, heading, forward: 0, sideways: 0, wheel: 0, boost: 1, boosting: false, drifting: false });
  }

  /** @param {{steer:number, held:Set<string>, amount?:Record<string,number>}} input `amount` is how far a trigger is pulled, 0 to 1 */
  update(seconds, { steer, held, amount = {} }) {
    const gas = held.has('gas') ? amount.gas ?? 1 : 0;
    const brake = held.has('brake') ? amount.brake ?? 1 : 0;
    this.wheel = towards(this.wheel, steer, seconds * 6);
    this.drifting = held.has('drift') && Math.abs(this.forward) > 6;
    this.boosting = held.has('boost') && this.boost > 0 && this.forward > -1;
    this.boost = Math.max(0, Math.min(1, this.boost + (this.boosting ? -seconds / BOOST_SECONDS : seconds / (this.drifting ? 4 : BOOST_REFILL_SECONDS))));
    // An empty tank must be let go of before it starts again.
    if (this.boost === 0) this.empty = true;
    if (!held.has('boost')) this.empty = false;
    if (this.empty) this.boosting = false;

    const top = this.boosting ? BOOST_TOP : TOP_SPEED * gas;
    if (brake) this.forward = towards(this.forward, -REVERSE_TOP, (this.forward > 0 ? BRAKE : 8) * brake * seconds);
    else if (gas || this.boosting) this.forward = towards(this.forward, top, (this.boosting ? BOOST_GAS : GAS) * (this.forward > top ? 0.6 * gas ** 2 : 1 - 0.55 * Math.max(0, this.forward) / top) * seconds);
    else this.forward = towards(this.forward, 0, ROLLING * seconds);
    if (this.drifting) this.forward = towards(this.forward, 0, 5 * Math.abs(this.wheel) * seconds);

    const pace = Math.abs(this.forward);
    const turn = this.wheel * Math.min(1, pace / 7) * (2.1 / (1 + pace / 42)) * (this.drifting ? 1.55 : 1) * Math.sign(this.forward || 1);
    const change = -turn * seconds;
    this.heading += change;
    // The car keeps going where it was going; grip then pulls it into line.
    const cos = Math.cos(change);
    const sin = Math.sin(change);
    const { forward, sideways } = this;
    this.forward = forward * cos + sideways * sin;
    this.sideways = (sideways * cos - forward * sin) * Math.exp(-(this.drifting ? DRIFT_GRIP : GRIP) * seconds);

    this.x += (Math.sin(this.heading) * this.forward + Math.cos(this.heading) * this.sideways) * seconds;
    this.z += (Math.cos(this.heading) * this.forward - Math.sin(this.heading) * this.sideways) * seconds;
  }

  /**
   * Keeps the car on the road.
   * @param {{x:number,z:number,sx:number,sz:number,heading:number}} near closest middle of the road, the way across it and the way along it
   * @returns {number} how hard it hit the barrier, 0 when it did not
   */
  stayOn(near, halfWidth, seconds) {
    const across = (this.x - near.x) * near.sx + (this.z - near.z) * near.sz;
    const over = Math.abs(across) - halfWidth;
    if (over <= 0) return 0;
    const side = Math.sign(across);
    this.x -= near.sx * side * over;
    this.z -= near.sz * side * over;
    // Turn the nose along the road, so a head-on crash never leaves you stuck.
    let off = near.heading - this.heading;
    off -= Math.round(off / Math.PI) * Math.PI;
    const facingWall = (Math.sin(this.heading) * near.sx + Math.cos(this.heading) * near.sz) * side > 0;
    const nudge = facingWall ? Math.max(-1, Math.min(1, off * 4)) * 2.4 * seconds : 0;
    let vx = Math.sin(this.heading) * this.forward + Math.cos(this.heading) * this.sideways;
    let vz = Math.cos(this.heading) * this.forward - Math.sin(this.heading) * this.sideways;
    const outward = (vx * near.sx + vz * near.sz) * side;
    this.heading += nudge;
    if (outward <= 0) return 0;
    vx -= near.sx * side * outward * 1.25;
    vz -= near.sz * side * outward * 1.25;
    this.forward = (Math.sin(this.heading) * vx + Math.cos(this.heading) * vz) * (1 - Math.min(0.3, outward * 0.012));
    this.sideways = Math.cos(this.heading) * vx - Math.sin(this.heading) * vz;
    return outward;
  }
}
