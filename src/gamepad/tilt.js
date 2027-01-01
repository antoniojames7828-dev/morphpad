/** Degrees of wheel turn for full steering at normal sensitivity. */
const FULL_TURN = 26;
const DEAD_ZONE = 1.5;
/** How much of each new reading to use; the rest is the old value. */
const FRESHNESS = 0.35;

/**
 * Steering from how the phone is turned, like holding a steering wheel.
 *
 * @param {{x:number,y:number,z:number}} gravity accelerometer reading, with gravity
 * @param {number} screenAngle how far the screen is turned: 0, 90, 180 or 270
 * @param {number} sensitivity 1 is normal; higher steers more for less tilt
 * @returns {number} -1 full left to 1 full right
 */
export function steerFromTilt({ x, y, z }, screenAngle, sensitivity = 1) {
  const total = Math.hypot(x, y, z);
  if (total < 1) return 0;
  const turn = (screenAngle * Math.PI) / 180;
  const towardsRight = x * Math.cos(turn) - y * Math.sin(turn);
  const degrees = (Math.asin(Math.max(-1, Math.min(1, -towardsRight / total))) * 180) / Math.PI;
  const past = Math.max(0, Math.abs(degrees) - DEAD_ZONE) * Math.sign(degrees);
  return Math.max(-1, Math.min(1, (past * sensitivity) / FULL_TURN));
}

/** Listens to the phone's accelerometer while a car game wants tilt steering. */
export class Tilt {
  constructor() {
    this.value = 0;
    this.sensitivity = 1;
    this.heard = false;
    this.onMotion = (event) => {
      const gravity = event.accelerationIncludingGravity;
      if (gravity?.x == null) return;
      this.heard = true;
      const angle = window.screen.orientation?.angle ?? 90;
      this.value += (steerFromTilt(gravity, angle, this.sensitivity) - this.value) * FRESHNESS;
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    window.addEventListener('devicemotion', this.onMotion);
  }

  stop() {
    this.running = false;
    this.value = 0;
    window.removeEventListener('devicemotion', this.onMotion);
  }
}
