export const MODE_LABELS = { auto: 'Auto', burst: 'Burst', single: 'Single' };

/** Magazine, fire modes and reload. Counts shots; the game draws them. */
export class Weapon {
  constructor({ name, round = '', magazine, reserve, interval, reloadTime, modes, kick }) {
    Object.assign(this, { name, round, magazine, reserve, interval, reloadTime, modes, kick });
    this.ammo = magazine;
    this.modeIndex = 0;
    this.cooldown = 0;
    this.burst = 0;
    this.reloading = 0;
  }

  get mode() {
    return this.modes[this.modeIndex];
  }

  /** @returns {boolean} false when this weapon has only one mode */
  nextMode() {
    this.burst = 0;
    this.modeIndex = (this.modeIndex + 1) % this.modes.length;
    return this.modes.length > 1;
  }

  reload() {
    if (this.reloading > 0 || this.ammo === this.magazine || this.reserve === 0) return false;
    this.reloading = this.reloadTime;
    this.burst = 0;
    return true;
  }

  /** Putting the weapon away interrupts a reload or a burst. */
  holster() {
    this.reloading = 0;
    this.burst = 0;
  }

  /** @returns {number} shots fired in this step */
  update(seconds, { held, pressed }) {
    this.cooldown -= seconds;
    if (this.reloading > 0) {
      this.reloading -= seconds;
      if (this.reloading > 0) return 0;
      this.reloading = 0;
      const loaded = Math.min(this.magazine - this.ammo, this.reserve);
      this.ammo += loaded;
      this.reserve -= loaded;
    }
    if (pressed && this.mode === 'burst' && this.burst === 0) this.burst = 3;
    const wants = () => this.burst > 0
      || (this.mode === 'auto' && (held || pressed))
      || (this.mode === 'single' && pressed);
    let shots = 0;
    while (this.cooldown <= 1e-9 && this.ammo > 0 && wants()) {
      shots += 1;
      this.ammo -= 1;
      if (this.burst > 0) this.burst -= 1;
      this.cooldown += this.interval;
      if (this.mode === 'single' || (this.mode === 'auto' && !held)) break;
    }
    // Idle time must not save up extra shots.
    this.cooldown = Math.max(0, this.cooldown);
    if (this.ammo === 0 && (held || pressed)) this.reload();
    return shots;
  }
}
