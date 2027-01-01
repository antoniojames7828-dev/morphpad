/** Square map that turns with the player. World units are metres; +z is south. */
export class Minimap {
  constructor({ range = 22 } = {}) {
    this.range = range;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'gp-minimap';
    this.context = this.canvas.getContext('2d');
  }

  resize() {
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.size = this.canvas.clientWidth;
    this.canvas.width = Math.round(this.size * this.ratio);
    this.canvas.height = this.canvas.width;
  }

  /** @param {{x:number,z:number,heading:number,walls:Array,dots:Array}} map */
  draw({ x, z, heading, walls = [], dots = [], road = null }) {
    const { context: c, size, ratio } = this;
    if (!size) return;
    const half = size / 2;
    const scale = half / this.range;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, size, size);
    c.fillStyle = 'rgba(28, 32, 35, .78)';
    c.fillRect(0, 0, size, size);
    c.save();
    c.beginPath();
    c.rect(0, 0, size, size);
    c.clip();
    c.translate(half, half);
    c.rotate((-heading * Math.PI) / 180);
    c.scale(scale, scale);
    c.translate(-x, -z);
    if (road) {
      c.strokeStyle = 'rgba(205, 210, 212, .5)';
      c.lineWidth = road.width;
      c.lineJoin = 'round';
      c.beginPath();
      for (const [px, pz] of road.points) c.lineTo(px, pz);
      c.closePath();
      c.stroke();
    }
    c.fillStyle = 'rgba(205, 210, 212, .34)';
    for (const wall of walls) c.fillRect(wall.x - wall.w / 2, wall.z - wall.d / 2, wall.w, wall.d);
    for (const dot of dots) {
      c.fillStyle = dot.color;
      c.beginPath();
      c.arc(dot.x, dot.z, 2.4 / scale, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
    c.strokeStyle = 'rgba(255, 255, 255, .17)';
    c.lineWidth = 1;
    for (const ring of [0.33, 0.66, 0.97]) {
      c.beginPath();
      c.arc(half, half, half * ring, 0, Math.PI * 2);
      c.stroke();
    }
    const view = c.createLinearGradient(0, half, 0, half * 0.15);
    view.addColorStop(0, 'rgba(255, 255, 255, .3)');
    view.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = view;
    c.beginPath();
    c.moveTo(half, half);
    c.arc(half, half, half * 0.85, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(half, half - 6);
    c.lineTo(half + 4.5, half + 5);
    c.lineTo(half, half + 2.5);
    c.lineTo(half - 4.5, half + 5);
    c.fill();
  }
}
