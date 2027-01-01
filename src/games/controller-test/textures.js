import * as THREE from 'three';

/** Repeatable random numbers, so the ruin looks the same every time. */
export function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that repeats without a seam. Values are 0..1. */
function noiseLayer(size, cells, random) {
  const grid = Float32Array.from({ length: cells * cells }, random);
  const out = new Float32Array(size * size);
  const step = cells / size;
  for (let y = 0; y < size; y += 1) {
    const gy = y * step;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    const sy = fy * fy * (3 - 2 * fy);
    const row = y0 * cells;
    const nextRow = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x += 1) {
      const gx = x * step;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const sx = fx * fx * (3 - 2 * fx);
      const x1 = (x0 + 1) % cells;
      const top = grid[row + x0] + (grid[row + x1] - grid[row + x0]) * sx;
      const bottom = grid[nextRow + x0] + (grid[nextRow + x1] - grid[nextRow + x0]) * sx;
      out[y * size + x] = top + (bottom - top) * sy;
    }
  }
  return out;
}

function layered(size, cells, count, random) {
  const out = new Float32Array(size * size);
  let weight = 0.5;
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const layer = noiseLayer(size, cells * 2 ** i, random);
    for (let p = 0; p < out.length; p += 1) out[p] += layer[p] * weight;
    total += weight;
    weight *= 0.55;
  }
  for (let p = 0; p < out.length; p += 1) out[p] /= total;
  return out;
}

const smooth = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

function texture(data, size, { color = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Height of still water, in the same scale as the concrete around it. */
const WATER_LEVEL = 0.5;

/**
 * Weathered concrete: colour, bumps and shine from one height field.
 * With `wet`, low areas fill with still, mirror-like water. `mapOnly` makes
 * just the colour, for the lighter mode.
 */
export function concrete({ size = 512, seed = 1, tint = [118, 114, 107], wet = false, bump = 2.6, mapOnly = false }) {
  const random = randomFrom(seed);
  const broad = layered(size, 3, 4, random);
  const fine = layered(size, 24, 4, random);
  const stains = layered(size, 5, 3, random);
  const height = new Float32Array(size * size);
  const color = new Uint8ClampedArray(size * size * 4);
  const shine = new Uint8ClampedArray(size * size * 4);
  for (let p = 0; p < height.length; p += 1) {
    // Every change is gradual: a sharp step here shows up as a black line.
    const broken = smooth(0.48, 0.74, broad[p]);
    const pit = smooth(0.62, 0.86, fine[p]);
    const pool = wet ? smooth(0.54, 0.38, broad[p]) : 0;
    const rough = broad[p] * 0.8 + fine[p] * (0.28 + broken * 0.22) - pit * 0.1;
    height[p] = rough + (WATER_LEVEL - rough) * pool;
    const grit = 0.9 + random() * 0.2;
    const shade = (0.45 + fine[p] * 0.9 + broad[p] * 0.2 - broken * 0.1) * (1 - pit * 0.15) * grit;
    const stain = smooth(0.52, 0.72, stains[p]);
    const damp = wet ? 0.62 - pool * 0.17 : 1 - stain * 0.38;
    const rust = broken * stain * 0.3;
    color[p * 4] = tint[0] * shade * damp * (1 + rust);
    color[p * 4 + 1] = tint[1] * shade * damp;
    color[p * 4 + 2] = tint[2] * shade * damp * (1 - rust);
    color[p * 4 + 3] = 255;
    // three.js reads roughness from green and metalness from blue.
    shine[p * 4 + 1] = wet ? 150 - pool * 138 - stain * 45 : 232 - stain * 70;
    shine[p * 4 + 3] = 255;
  }
  if (mapOnly) return { map: texture(color, size, { color: true }) };
  const normal = new Uint8ClampedArray(size * size * 4);
  const scale = (bump * size) / 128;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const p = y * size + x;
      const dx = (height[y * size + ((x + 1) % size)] - height[y * size + ((x + size - 1) % size)]) * scale;
      const dy = (height[((y + 1) % size) * size + x] - height[((y + size - 1) % size) * size + x]) * scale;
      const length = Math.hypot(dx, dy, 1);
      normal[p * 4] = (-dx / length) * 127 + 128;
      normal[p * 4 + 1] = (dy / length) * 127 + 128;
      normal[p * 4 + 2] = (1 / length) * 127 + 128;
      normal[p * 4 + 3] = 255;
    }
  }
  return {
    map: texture(color, size, { color: true }),
    normalMap: texture(normal, size),
    roughnessMap: texture(shine, size),
  };
}

/** Sleeve cloth: blotches of muted green and brown. */
export function camouflage() {
  const size = 128;
  const random = randomFrom(9);
  const a = layered(size, 5, 3, random);
  const b = layered(size, 7, 3, random);
  const weave = layered(size, 32, 2, random);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let p = 0; p < a.length; p += 1) {
    const base = a[p] > 0.56 ? [72, 74, 52] : b[p] > 0.55 ? [88, 76, 58] : [104, 100, 78];
    const shade = 0.7 + weave[p] * 0.5;
    for (let i = 0; i < 3; i += 1) data[p * 4 + i] = base[i] * shade;
    data[p * 4 + 3] = 255;
  }
  return texture(data, size, { color: true });
}

/** House fronts for the skyline: rows of dark windows, a few still lit. */
export function facade() {
  const size = 256;
  const random = randomFrom(21);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  c.fillStyle = '#5b6064';
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i += 1) {
    c.fillStyle = random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.07)';
    c.fillRect(random() * size, random() * size, 2 + random() * 8, 4 + random() * 26);
  }
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const lit = random() > 0.95;
      c.fillStyle = lit ? '#e0a45c' : random() > 0.3 ? '#1d2226' : '#31383d';
      c.fillRect(x * 32 + 9, y * 32 + 8, 14, 18);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** A soft round puff, for smoke, dust and shade where things meet the floor. */
export function puff() {
  const size = 128;
  const random = randomFrom(4);
  const noise = layered(size, 4, 4, random);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const p = y * size + x;
      const distance = Math.hypot(x / size - 0.5, y / size - 0.5) * 2;
      data.set([255, 255, 255, 255 * smooth(1, 0.05, distance + (noise[p] - 0.5) * 0.9 * distance)], p * 4);
    }
  }
  return texture(data, size, { color: true });
}

/** Muzzle flash: a hot core with uneven spikes. */
export function flare() {
  const size = 128;
  const random = randomFrom(33);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  c.translate(size / 2, size / 2);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 11; i += 1) {
    c.save();
    c.rotate((i / 11) * Math.PI * 2 + random() * 0.4);
    const reach = 26 + random() * 36;
    const glow = c.createLinearGradient(0, 0, reach, 0);
    glow.addColorStop(0, 'rgba(255, 214, 140, .8)');
    glow.addColorStop(1, 'rgba(255, 110, 20, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.moveTo(0, -7);
    c.lineTo(reach, 0);
    c.lineTo(0, 7);
    c.fill();
    c.restore();
  }
  const core = c.createRadialGradient(0, 0, 0, 0, 0, 34);
  core.addColorStop(0, 'rgba(255, 250, 225, 1)');
  core.addColorStop(0.3, 'rgba(255, 190, 90, .8)');
  core.addColorStop(1, 'rgba(255, 100, 10, 0)');
  c.fillStyle = core;
  c.fillRect(-size / 2, -size / 2, size, size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
