/** Lets through short bursts, then a steady pace. */
export class Pace {
  constructor({ burst, perSecond }) {
    Object.assign(this, { burst, perSecond });
    this.left = new Map();
  }

  /** @returns {boolean} whether this one may go ahead */
  allow(key, now = Date.now()) {
    const { amount, at } = this.left.get(key) ?? { amount: this.burst, at: now };
    const filled = Math.min(this.burst, amount + ((now - at) / 1000) * this.perSecond);
    const allowed = filled >= 1;
    this.left.set(key, { amount: allowed ? filled - 1 : filled, at: now });
    return allowed;
  }
}
