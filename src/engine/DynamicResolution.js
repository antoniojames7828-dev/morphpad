/**
 * Lowers the 3D resolution when the phone falls below 55 FPS and raises it
 * again once there is room. Stays between 0.65x and 1.0x.
 */
export class DynamicResolution {
  constructor({ min = 0.65, max = 1, lowFps = 55, goodFps = 58, scale = max } = {}) {
    Object.assign(this, { min, max, lowFps, goodFps });
    this.scale = scale;
    this.fps = 0;
    this.time = 0;
    this.frames = 0;
    this.goodSeconds = 0;
    this.patience = 3;
    this.warmUp = 0.3; // the first frames still settle
  }

  /** @param {number} seconds real time since the last frame
   *  @returns {boolean} whether the scale changed */
  update(seconds) {
    if (this.warmUp > 0) {
      this.warmUp -= seconds;
      return false;
    }
    this.time += seconds;
    this.frames += 1;
    if (this.time < 1) return false;
    this.fps = this.frames / this.time;
    this.time = 0;
    this.frames = 0;
    const before = this.scale;
    if (this.fps < this.lowFps) {
      // A recent rise was too much, so wait longer before the next try.
      if (this.goodSeconds === 0 && this.justRaised) this.patience = Math.min(30, this.patience * 2);
      this.goodSeconds = 0;
      this.justRaised = false;
      // Far too slow: go straight to what should fit, not there in small steps.
      const fits = Math.floor(this.scale * Math.sqrt(this.fps / 60) * 20) / 20;
      this.scale = Math.max(this.min, Math.min(this.scale - 0.1, fits));
    } else if (this.fps >= this.goodFps && this.scale < this.max) {
      this.goodSeconds += 1;
      if (this.goodSeconds >= this.patience) {
        this.goodSeconds = 0;
        this.justRaised = true;
        this.scale = Math.min(this.max, this.scale + 0.05);
      }
    }
    return this.scale !== before;
  }
}
