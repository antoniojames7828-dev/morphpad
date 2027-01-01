const MARKS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const VISIBLE_DEGREES = 130;

/** Shortest turn from one heading to another, -180 to 180. */
export function headingDelta(from, to) {
  return ((to - from + 540) % 360 + 360) % 360 - 180;
}

/** Compass strip with an objective marker (emerald) and pings (amber). */
export class Compass {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'gp-compass';
    this.context = this.canvas.getContext('2d');
  }

  resize() {
    this.ratio = Math.min(window.devicePixelRatio || 1, 3);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
  }

  draw({ heading = 0, objective = null, pings = [] }) {
    const { context: c, width, height } = this;
    if (!width) return;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    const perDegree = width / VISIBLE_DEGREES;
    const textY = height * 0.42;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let degree = 0; degree < 360; degree += 15) {
      const delta = headingDelta(heading, degree);
      if (Math.abs(delta) > VISIBLE_DEGREES / 2) continue;
      const x = width / 2 + delta * perDegree;
      c.globalAlpha = 1 - (Math.abs(delta) / (VISIBLE_DEGREES / 2)) ** 2;
      c.fillStyle = '#e2e8f0';
      if (MARKS[degree]) {
        c.font = `700 ${Math.round(height * 0.4)}px sans-serif-condensed, system-ui, sans-serif`;
        c.fillText(MARKS[degree], x, textY);
      } else {
        c.fillRect(x - 0.5, textY - height * 0.1, 1, height * 0.2);
      }
    }
    c.globalAlpha = 1;
    for (const ping of pings) this.marker(ping.bearing, heading, perDegree, '#fbbf24');
    if (objective) this.marker(objective.bearing, heading, perDegree, '#10b981');
    c.fillStyle = '#06b6d4';
    c.fillRect(width / 2 - 1, 0, 2, height * 0.16);
  }

  marker(bearing, heading, perDegree, color) {
    const { context: c, width, height } = this;
    const size = height * 0.15;
    const edge = VISIBLE_DEGREES / 2 - 4;
    const delta = Math.max(-edge, Math.min(edge, headingDelta(heading, bearing)));
    const x = width / 2 + delta * perDegree;
    const y = height * 0.82;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - size);
    c.lineTo(x + size, y);
    c.lineTo(x, y + size);
    c.lineTo(x - size, y);
    c.fill();
  }
}
