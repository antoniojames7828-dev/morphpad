/** The crosshair must rest on a target this long, so a quick turn past one does not shoot. */
const SETTLE_SECONDS = 0.12;

/** Pulls the trigger while the crosshair is on a target. */
export class AutoFire {
  constructor() {
    this.seconds = 0;
  }

  /** @returns {boolean} whether to fire now */
  update(seconds, { on, onTarget }) {
    this.seconds = on && onTarget ? this.seconds + seconds : 0;
    return this.seconds >= SETTLE_SECONDS;
  }
}
