import * as THREE from 'three';
import { Checklist, carTogether } from '../../engine/Checklist.js';
import { timeFrames, warmUp } from '../../engine/quality.js';
import { Street, ROAD } from './street.js';
import { CarBody } from './CarBody.js';
import { Horn } from './horn.js';

const CAR_HALF_WIDTH = 0.95;
const ROAD_POINTS = 720;
const CAMERAS = [
  { behind: 6.2, up: 2.3, ahead: 6, lift: 0.75, pull: 9 },
  { behind: 10.5, up: 4.6, ahead: 7, lift: 0.9, pull: 7 },
  { behind: -1.25, up: 1.08, ahead: 14, lift: 0.95, pull: 60 },
];
const CHECKS = [
  ['left', 'Steer left'], ['right', 'Steer right'], ['gas', 'Gas'], ['brake', 'Brake'], ['reverse', 'Reverse'],
  ['drift', 'Drift'], ['boost', 'Boost'], ['camera', 'Camera'], ['horn', 'Horn'],
  ['look', 'Look around'], ['reset', 'Reset'],
];
const SMOKE = 16;
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);

/** 83.42 becomes 1:23.4 */
export function lapTime(seconds) {
  const tenths = Math.floor(seconds * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

class CarTest extends Street {
  constructor({ canvas, overlay, haptics }) {
    super();
    this.haptics = haptics;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.exposure;
    this.samples = Array.from({ length: ROAD_POINTS }, (_, i) => {
      const place = new THREE.Vector3();
      const side = new THREE.Vector3();
      const heading = this.at((i / ROAD_POINTS) * this.length, place, side);
      return { x: place.x, z: place.z, sx: side.x, sz: side.z, heading };
    });
    this.road = { width: ROAD * 2, points: this.samples.filter((_, i) => i % 6 === 0).map(({ x, z }) => [x, z]) };
    const start = this.samples[0];
    this.driver = new CarBody(start);
    this.near = 0;
    this.paint.color.set('#e8742c');
    this.view = 0;
    this.time = 0;
    this.lapSeconds = 0;
    this.lap = 1;
    this.best = null;
    this.halfway = false;
    this.sinceScrape = 1;
    this.horn = new Horn();
    this.buildEffects();
    this.fresh = true;
    this.checklist = new Checklist({ checks: CHECKS, label: 'Steer, gas and drift together', together: carTogether });
    overlay.append(this.checklist.element);
  }

  buildEffects() {
    this.smoke = Array.from({ length: SMOKE }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: '#aab4cc', transparent: true, depthWrite: false, opacity: 0 }));
      sprite.visible = false;
      this.scene.add(sprite);
      return { sprite, life: 0 };
    });
    this.nextSmoke = 0;
    this.smokeClock = 0;
    this.flames = [-0.45, 0.45].map((x) => {
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: '#55e6ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      flame.position.set(x, 0.42, -2.45);
      flame.visible = false;
      this.body.add(flame);
      return flame;
    });
  }

  resize(width, height, pixelRatio) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    super.resize(width / height);
  }

  async prepare() {
    this.placeCar(0, { held: new Set() });
    this.placeCamera(0, { turn: { x: 0 }, held: new Set() });
    this.fresh = true;
    const finish = await warmUp(this.renderer, this.scene, this.camera);
    finish();
  }

  measure() {
    return timeFrames(this.renderer, () => this.renderer.render(this.scene, this.camera));
  }

  /** Closest road sample, looking only near the last one. */
  findNear() {
    let best = Infinity;
    let found = this.near;
    for (let step = -12; step <= 12; step += 1) {
      const index = (this.near + step + ROAD_POINTS) % ROAD_POINTS;
      const point = this.samples[index];
      const distance = (point.x - this.driver.x) ** 2 + (point.z - this.driver.z) ** 2;
      if (distance < best) {
        best = distance;
        found = index;
      }
    }
    return found;
  }

  frame(seconds, input, speed) {
    const { driver } = this;
    this.time += seconds;
    driver.update(seconds, input);
    const before = this.near;
    this.near = this.findNear();
    this.sinceScrape += seconds;
    const bump = driver.stayOn(this.samples[this.near], ROAD - CAR_HALF_WIDTH, seconds);
    if (bump > 2 && this.sinceScrape > 0.25) {
      this.sinceScrape = 0;
      this.haptics(bump > 9 ? 'blast' : 'hit');
    }
    this.countLap(before, seconds);
    if (input.pressed.has('camera')) {
      this.view = (this.view + 1) % CAMERAS.length;
      this.fresh = true;
    }
    if (input.pressed.has('reset')) this.backToRoad();
    this.horn.set(input.held.has('horn'));
    this.placeCar(seconds, input);
    this.placeCamera(seconds, input);
    this.updateSmoke(seconds);
    this.tick(input);
    this.checklist.update(seconds, input, speed);
    this.renderer.render(this.scene, this.camera);

    const around = ((driver.heading - this.samples[this.near].heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    const wrongWay = Math.abs(around) > 2 && driver.forward > 4;
    return {
      speed: Math.round(Math.abs(driver.forward) * 3.6),
      gear: driver.forward < -0.3 ? 'R' : 'D',
      boost: driver.boost,
      wheel: driver.wheel,
      lap: wrongWay ? 'Wrong way' : `Lap ${this.lap}  ${lapTime(this.lapSeconds)}`,
      lapNote: this.best === null ? '' : `Best ${lapTime(this.best)}`,
      map: { x: driver.x, z: driver.z, heading: 180 - (driver.heading * 180) / Math.PI, road: this.road },
      active: driver.boosting ? ['boost'] : [],
      viewers: null,
      signal: speed.fps ? `${Math.round(speed.fps)} FPS` : '',
    };
  }

  /** Puts the car back in the middle of the road, standing still. */
  backToRoad() {
    const { x, z, heading } = this.samples[this.near];
    Object.assign(this.driver, { x, z, heading, forward: 0, sideways: 0 });
    this.fresh = true;
    this.checklist.mark('reset');
  }

  countLap(before, seconds) {
    this.lapSeconds += seconds;
    if (Math.abs(this.near - ROAD_POINTS / 2) < 20) this.halfway = true;
    const crossed = before > ROAD_POINTS * 0.9 && this.near < ROAD_POINTS * 0.1;
    if (!crossed || !this.halfway) return;
    this.best = this.best === null ? this.lapSeconds : Math.min(this.best, this.lapSeconds);
    this.lap += 1;
    this.lapSeconds = 0;
    this.halfway = false;
    this.haptics('hit');
  }

  /** Ticks off what the car has really done, not just what was touched. */
  tick({ steer, held, pressed }) {
    const { driver, checklist } = this;
    if (steer < -0.3 && driver.wheel < -0.3) checklist.mark('left');
    if (steer > 0.3 && driver.wheel > 0.3) checklist.mark('right');
    if (held.has('gas') && driver.forward > 3) checklist.mark('gas');
    if (held.has('brake')) checklist.mark('brake');
    if (held.has('brake') && driver.forward < -1) checklist.mark('reverse');
    if (driver.drifting) checklist.mark('drift');
    if (driver.boosting) checklist.mark('boost');
    if (pressed.has('camera')) checklist.mark('camera');
    if (held.has('horn')) checklist.mark('horn');
  }

  placeCar(seconds, input) {
    const { driver } = this;
    this.car.position.set(driver.x, 0, driver.z);
    this.car.rotation.y = driver.heading;
    const blend = ease(8, seconds);
    this.body.rotation.z += (-driver.wheel * Math.min(1, driver.forward / 30) * 0.05 - this.body.rotation.z) * blend;
    const nod = input.held.has('brake') && driver.forward > 2 ? 0.025 : driver.boosting ? -0.03 : 0;
    this.body.rotation.x += (nod - this.body.rotation.x) * blend;
    this.body.position.y = Math.sin(this.time * 23) * 0.0002 * Math.abs(driver.forward);
    this.wheels.forEach((wheel, index) => {
      wheel.rotation.order = 'YXZ';
      wheel.rotation.y = index < 2 ? -driver.wheel * 0.45 : 0;
      wheel.rotation.x += (driver.forward / 0.34) * seconds;
    });
    const braking = input.held.has('brake') ? 1 : 0.35;
    for (const light of this.brakes) light.material.opacity += (braking - light.material.opacity) * ease(18, seconds);
    for (const flame of this.flames) {
      flame.visible = driver.boosting;
      flame.scale.setScalar(0.9 + Math.random() * 0.6);
    }
  }

  /** How far the player is looking away from straight ahead, in radians. */
  lookAround({ turn, held }, seconds) {
    let want = -turn.x * 2.4;
    if (held.has('peekLeft')) want = 1.3;
    if (held.has('peekRight')) want = -1.3;
    if (held.has('behind')) want = Math.PI;
    if (Math.abs(want) > 0.5) this.checklist.mark('look');
    this.peek = (this.peek ?? 0) + (want - (this.peek ?? 0)) * ease(held.has('behind') ? 40 : 9, seconds);
    return this.peek;
  }

  placeCamera(seconds, input) {
    const { driver, camera } = this;
    const { behind, up, ahead, lift, pull } = CAMERAS[this.view];
    // Lean towards where the car is really going, so a drift shows the side.
    const slide = this.view === 2 ? 0 : Math.atan2(driver.sideways, Math.max(8, Math.abs(driver.forward))) * 0.6;
    const peek = this.lookAround(input, seconds);
    const facing = driver.heading + slide + peek;
    const want = this.look.set(driver.x - Math.sin(facing) * behind, up, driver.z - Math.cos(facing) * behind);
    if (this.fresh || this.view === 2 || Math.abs(peek) > 0.05) camera.position.copy(want);
    else {
      // Follow along with the car first, then ease the rest.
      camera.position.x += driver.x - this.lastX;
      camera.position.z += driver.z - this.lastZ;
      camera.position.lerp(want, ease(pull, seconds));
    }
    this.fresh = false;
    this.lastX = driver.x;
    this.lastZ = driver.z;
    const gaze = driver.heading + peek;
    camera.lookAt(driver.x + Math.sin(gaze) * ahead, lift, driver.z + Math.cos(gaze) * ahead);
    const fov = (driver.boosting ? 70 : 56) + Math.min(8, Math.abs(driver.forward) * 0.14);
    camera.fov += (fov - camera.fov) * ease(5, seconds);
    camera.updateProjectionMatrix();
  }

  updateSmoke(seconds) {
    const { driver } = this;
    this.smokeClock -= seconds;
    if (driver.drifting && Math.abs(driver.sideways) > 1.5 && this.smokeClock <= 0) {
      this.smokeClock = 0.05;
      const puff = this.smoke[this.nextSmoke];
      this.nextSmoke = (this.nextSmoke + 1) % SMOKE;
      const wheel = this.nextSmoke % 2 ? 0.86 : -0.86;
      puff.sprite.position.set(wheel, 0.3, -1.4).applyAxisAngle(THREE.Object3D.DEFAULT_UP, driver.heading).add(this.car.position);
      puff.life = 0.8;
      puff.sprite.visible = true;
    }
    for (const puff of this.smoke) {
      if (puff.life <= 0) continue;
      puff.life -= seconds;
      const age = 1 - Math.max(0, puff.life) / 0.8;
      puff.sprite.scale.setScalar(0.8 + age * 3.2);
      puff.sprite.position.y += seconds * 0.8;
      puff.sprite.material.opacity = 0.3 * (1 - age);
      puff.sprite.visible = puff.life > 0;
    }
  }

  pause() {
    this.horn.set(false);
  }

  destroy() {
    this.horn.destroy();
    this.checklist.element.remove();
    super.destroy();
    this.renderer.dispose();
  }
}

export function create(options) {
  return new CarTest(options);
}
