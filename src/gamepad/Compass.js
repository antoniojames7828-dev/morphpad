const MARKS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
const VISIBLE_DEGREES = 130;

/** Shortest turn from one heading to another, -180 to 180. */
export function headingDelta(from, to) {
  return ((to - from + 540) % 360 + 360) % 360 - 180;
}

/** Compass strip with an objective marker (blue) and pings (amber). */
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
    const base = height * 0.62;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.shadowColor = 'rgba(0, 0, 0, .7)';
    c.shadowBlur = 3;
    for (let degree = 0; degree < 360; degree += 5) {
      const delta = headingDelta(heading, degree);
      if (Math.abs(delta) > VISIBLE_DEGREES / 2) continue;
      const x = width / 2 + delta * perDegree;
      c.globalAlpha = 1 - (Math.abs(delta) / (VISIBLE_DEGREES / 2)) ** 3;
      c.fillStyle = '#f4f4f2';
      const tall = degree % 15 === 0;
      c.fillRect(x - 0.6, base - height * (tall ? 0.2 : 0.09), 1.2, height * (tall ? 0.2 : 0.09));
      if (MARKS[degree]) {
        c.font = `600 ${Math.round(height * 0.3)}px sans-serif-condensed, "Roboto Condensed", system-ui, sans-serif`;
        c.fillText(MARKS[degree], x, base - height * 0.28);
      }
    }
    c.globalAlpha = 0.7;
    c.fillRect(0, base, width, 1);
    c.globalAlpha = 1;
    c.shadowBlur = 0;
    for (const ping of pings) this.marker(ping.bearing, heading, perDegree, '#ffb454');
    if (objective) this.marker(objective.bearing, heading, perDegree, '#4db5ff');
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(width / 2 - 4, 0);
    c.lineTo(width / 2 + 4, 0);
    c.lineTo(width / 2, 5);
    c.fill();
  }

  marker(bearing, heading, perDegree, color) {
    const { context: c, width, height } = this;
    const size = height * 0.17;
    const edge = VISIBLE_DEGREES / 2 - 4;
    const delta = Math.max(-edge, Math.min(edge, headingDelta(heading, bearing)));
    const x = width / 2 + delta * perDegree;
    const y = height * 0.82;
    c.fillStyle = 'rgba(12, 16, 20, .75)';
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x, y - size);
    c.lineTo(x + size, y);
    c.lineTo(x, y + size);
    c.lineTo(x - size, y);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = color;
    c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
  }
}
