import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import moves from './assets/apex_moves.json';
import { Eyes } from './eyes.js';
import { figureLights, figureMaterial } from './figure.js';
import { groundShadow } from './shadow.js';

/** What only the player's own eye sees, and what only the wet ground mirrors. */
export const EYE_ONLY = 2;
export const MIRROR_ONLY = 1;

const CLIPS = ['idle', 'walk', 'run', 'crouch', 'crouchwalk', 'slide', 'jump', 'fall'];
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const RECORDED_FPS = 30;
/** Metres one full stride of a recording covers. */
const STRIDE = Object.fromEntries(['walk', 'run', 'crouchwalk'].map((name) => [name, (moves.speed[name] * moves.frames[name]) / RECORDED_FPS]));
const FALL_SECONDS = moves.frames.fall / RECORDED_FPS;
/** Bullets meet him here: between two bones, and how thick. */
const PARTS = [['head', 'head', 0.13, 0.09], ['spine01', 'neck01', 0.19, 0], ['spine03', 'spine01', 0.2, 0], ['root', 'root', 0.19, 0],
  ['upperleg01L', 'lowerleg01L', 0.11, 0], ['upperleg01R', 'lowerleg01R', 0.11, 0], ['lowerleg01L', 'footL', 0.1, 0], ['lowerleg01R', 'footR', 0.1, 0]];

const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = (low, high, value) => {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
};

/** How much of each recorded movement shows for what the body is doing. */
export function blendFor({ speed = 0, low = false, sliding = false, air = false, dead = false }) {
  const weights = Object.fromEntries(CLIPS.map((name) => [name, 0]));
  if (dead) weights.fall = 1;
  else if (sliding) weights.slide = 1;
  else if (air) weights.jump = 1;
  else {
    const moving = smooth(0.1, 0.8, speed);
    const running = smooth(1.7, 2.8, speed);
    if (low) {
      weights.crouch = 1 - moving;
      weights.crouchwalk = moving;
    } else {
      weights.idle = 1 - moving;
      weights.walk = moving * (1 - running);
      weights.run = moving * running;
    }
  }
  return weights;
}

/** One soldier's whole body: recorded movement, a glance at whoever comes near, and what a hit does to him. */
export class Operator {
  /**
   * @param {{scene:THREE.Object3D, animations:THREE.AnimationClip[]}} model
   * @param {{gun:THREE.Mesh, glass:THREE.Mesh, far:THREE.Mesh}} rifle
   * @param {boolean} own the player's own body: his eye sees no head or arms, the puddles do
   */
  constructor(model, rifle, { own = false, second = true } = {}) {
    this.own = own;
    this.root = new THREE.Group();
    const body = clone(model.scene);
    this.root.add(body);
    this.lights = figureLights();
    this.bones = {};
    const parts = {};
    body.traverse((node) => {
      if (node.isBone) this.bones[node.name] = node;
      if (node.isSkinnedMesh) parts[node.name] = node;
      if (node.name === 'hold') this.hold = node;
    });
    // Every part hangs on the same bones, so they are worked out once.
    const { skeleton } = parts.body0;
    this.materials = [];
    const arms = skeleton.bones.map(({ name }, index) => (/^(upperarm|lowerarm|wrist|finger|metacarpal|neck|head)/.test(name) ? index : -1)).filter((index) => index >= 0);
    const dress = (mesh, near) => {
      const material = figureMaterial(mesh.material, this.lights, {
        cut: own && near ? 0.14 : 0,
        skin: mesh.name.startsWith('head') ? 0.34 : 0.1,
        sleeveless: own && near && mesh.isSkinnedMesh ? arms : null,
      });
      this.materials.push(material);
      const part = mesh;
      part.material = material;
      part.frustumCulled = false;
      if (mesh.isSkinnedMesh && mesh.skeleton !== skeleton) {
        // Each part was packed to its own scale; this brings it to the scale of the shared bones.
        mesh.bind(skeleton, skeleton.boneInverses[0].clone().invert().multiply(mesh.skeleton.boneInverses[0]).multiply(mesh.bindMatrix));
      }
      return mesh;
    };
    for (const mesh of Object.values(parts)) dress(mesh, mesh.name.endsWith('0'));
    const gun = dress(rifle.gun.clone(), true);
    const glass = rifle.glass.clone();
    glass.material = new THREE.MeshBasicMaterial({ color: '#10171b' });
    glass.frustumCulled = false;
    const far = dress(rifle.far.clone(), false);
    this.hold.add(gun, glass, far);
    this.near = [parts.body0, parts.arms0, parts.head0, gun, glass];
    this.far = [parts.body1, parts.arms1, parts.head1, far];
    this.shadows = [0, 1].slice(0, second ? 2 : 1).map((lamp) => this.far.map((mesh) => groundShadow(mesh, this.lights, lamp, this.hold)));
    for (const mesh of this.far) mesh.layers.set(MIRROR_ONLY);
    for (const mesh of this.near) mesh.layers.set(EYE_ONLY);
    for (const mesh of this.shadows.flat()) mesh.layers.set(EYE_ONLY);
    if (!own) {
      this.eyes = new Eyes(this.root, this.bones.head, this.lights, EYE_ONLY);
      this.near.push(...this.eyes.balls);
    }
    if (own) {
      for (const mesh of this.near.slice(1)) mesh.visible = false;
      this.fillCollar();
    }

    this.mixer = new THREE.AnimationMixer(body);
    this.actions = {};
    for (const clip of model.animations) {
      // Only turns, and where the hips are: nothing else ever changes.
      clip.tracks = clip.tracks.filter(({ name }) => name.endsWith('.quaternion') || name === 'root.position');
      const action = this.mixer.clipAction(clip);
      action.play();
      action.timeScale = 0;
      action.setEffectiveWeight(clip.name === 'idle' ? 1 : 0);
      this.actions[clip.name] = action;
    }
    this.weights = blendFor({});
    this.offsets = this.matchFeet();
    this.pose = new Map(Object.values(this.bones).map((bone) => [bone, { turn: bone.quaternion.clone(), place: bone.position.clone() }]));
    this.root.updateMatrixWorld(true);
    const turned = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    /** Each bone's own rest direction in the body, so turns can be given in body terms. */
    this.frames = new Map(Object.values(this.bones).map((bone) => [bone, turned.clone().multiply(bone.parent.getWorldQuaternion(new THREE.Quaternion()))]));
    this.time = Math.random() * 10;
    this.phase = 0;
    this.look = 0;
    this.nod = 0;
    this.way = 0;
    this.flinch = 0;
    this.flinchSide = 1;
    this.fallen = 0;
    this.parts = PARTS.map(([from, to, size, up]) => ({ from: this.bones[from], to: this.bones[to], head: from === 'head', up, sphere: new THREE.Sphere(new THREE.Vector3(), size) }));
    this.turn = new THREE.Quaternion();
    this.frame = new THREE.Quaternion();
    this.point = new THREE.Vector3();
  }

  /** From above, a body without a head is open at the neck: a dark shirt closes it. */
  fillCollar() {
    const chest = this.bones.spine01;
    this.root.updateMatrixWorld(true);
    const shirt = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#0b0d0a' }));
    const middle = chest.getWorldPosition(new THREE.Vector3()).lerp(this.bones.neck01.getWorldPosition(new THREE.Vector3()), 0.55);
    shirt.scale.set(0.175, 0.13, 0.115);
    shirt.position.copy(middle);
    shirt.layers.set(EYE_ONLY);
    this.root.add(shirt);
    chest.attach(shirt);
  }

  /** The recordings start on different feet: find in each where the left leg is furthest forward. */
  matchFeet() {
    return Object.fromEntries(Object.keys(STRIDE).map((name) => {
      const clip = this.actions[name].getClip();
      const track = clip.tracks.find((one) => one.name === 'upperleg01L.quaternion');
      const turn = track.createInterpolant(new Float32Array(4));
      let best = 0;
      let most = -Infinity;
      for (let i = 0; i < 40; i += 1) {
        const x = turn.evaluate((i / 40) * clip.duration)[0];
        if (x > most) { most = x; best = i / 40; }
      }
      return [name, best];
    }));
  }

  /** `near` draws every fold; far away a lighter body does. */
  showNear(near) {
    if (this.own || near === this.isNear) return;
    this.isNear = near;
    for (const mesh of this.near) mesh.visible = near;
    for (const mesh of this.far) {
      mesh.layers.set(MIRROR_ONLY);
      if (!near) mesh.layers.enable(EYE_ONLY);
    }
  }

  /** Turns a bone around an axis of the whole body, on top of the recorded pose. */
  bend(name, axis, angle) {
    const bone = this.bones[name];
    const frame = this.frames.get(bone);
    this.turn.setFromAxisAngle(axis, angle);
    this.frame.copy(frame).invert().multiply(this.turn).multiply(frame);
    bone.quaternion.premultiply(this.frame);
  }

  /**
   * @param {{side:number, ahead:number, low?:boolean, sliding?:boolean, air?:boolean, dead?:boolean}} move metres a second, seen from the body
   * @param {THREE.Vector3|null} eye whom he may look at
   */
  update(seconds, move, eye = null) {
    this.time += seconds;
    const speed = Math.hypot(move.side, move.ahead);
    const wanted = blendFor({ ...move, speed });
    const rate = ease(move.dead ? 22 : move.sliding || move.air ? 14 : 9, seconds);
    for (const name of CLIPS) this.weights[name] += (wanted[name] - this.weights[name]) * rate;
    const { weights } = this;
    const going = weights.walk + weights.run + weights.crouchwalk;
    const backwards = move.ahead < -0.2;
    if (going > 0.01) {
      const stride = (weights.walk * STRIDE.walk + weights.run * STRIDE.run + weights.crouchwalk * STRIDE.crouchwalk) / going;
      this.phase = (this.phase + (speed * seconds * (backwards ? -1 : 1)) / stride + 1) % 1;
    }
    this.fallen = move.dead ? Math.min(1, this.fallen + seconds / FALL_SECONDS) : 0;
    for (const [bone, { turn, place }] of this.pose) {
      bone.quaternion.copy(turn);
      bone.position.copy(place);
    }
    for (const name of CLIPS) {
      const action = this.actions[name];
      action.setEffectiveWeight(weights[name] < 0.004 ? 0 : weights[name]);
      const at = name in STRIDE ? (this.phase + this.offsets[name]) % 1 : name === 'fall' ? this.fallen * 0.999 : 0;
      action.time = at * action.getClip().duration;
    }
    this.mixer.update(0);
    for (const [bone, kept] of this.pose) {
      kept.turn.copy(bone.quaternion);
      kept.place.copy(bone.position);
    }
    this.react(seconds, move, speed, backwards, eye);
    this.root.updateMatrixWorld(true);
    this.eyes?.update(seconds, move.dead ? null : eye);
    for (const { from, to, up, sphere } of this.parts) {
      sphere.center.setFromMatrixPosition(from.matrixWorld);
      if (to !== from) sphere.center.lerp(this.point.setFromMatrixPosition(to.matrixWorld), 0.5);
      sphere.center.y += up;
    }
  }

  /** What no recording can know: where he walks, whom he sees, his breath, and a bullet. */
  react(seconds, move, speed, backwards, eye) {
    const alive = 1 - this.weights.fall;
    // Hips follow the feet sideways, the chest stays on target.
    const sideways = speed > 0.3 && !move.dead ? clamp(backwards ? Math.atan2(move.side, -move.ahead) : Math.atan2(-move.side, move.ahead), -1.1, 1.1) : 0;
    this.way += (sideways - this.way) * ease(8, seconds);
    this.bend('root', Y, this.way);
    this.bend('spine03', Y, -this.way * 0.6);
    this.bend('spine01', Y, -this.way * 0.4);
    const breath = Math.sin(this.time * 1.5) * alive;
    const sway = (Math.sin(this.time * 0.43) * 0.6 + Math.sin(this.time * 0.29 + 1) * 0.4) * this.weights.idle;
    let wanted = Math.sin(this.time * 0.21) * 0.35 * this.weights.idle;
    let nod = 0;
    if (eye && !move.dead) {
      const from = this.root.position;
      const near = Math.hypot(eye.x - from.x, eye.z - from.z);
      const facing = Math.atan2(eye.x - from.x, eye.z - from.z) - this.root.rotation.y;
      const away = Math.atan2(Math.sin(facing), Math.cos(facing));
      if (near < 9 && Math.abs(away) < 1.9) {
        wanted = clamp(away, -1.15, 1.15);
        nod = clamp((1.68 - eye.y) / Math.max(1, near), -0.25, 0.25);
      }
    }
    this.look += (wanted * alive - this.look) * ease(3.2, seconds);
    this.nod += (nod - this.nod) * ease(3, seconds);
    this.flinch *= 1 - ease(6, seconds);
    const { look, flinch } = this;
    this.bend('root', Z, sway * 0.008);
    this.bend('upperleg01L', Z, -sway * 0.008);
    this.bend('upperleg01R', Z, -sway * 0.008);
    this.bend('spine03', X, breath * 0.006 - flinch * 0.2);
    this.bend('spine02', Y, look * 0.16 + flinch * this.flinchSide * 0.34);
    this.bend('spine01', X, -breath * 0.011 - flinch * 0.12);
    this.bend('spine01', Y, look * 0.14);
    this.bend('clavicleL', Z, breath * 0.006);
    this.bend('clavicleR', Z, -breath * 0.006);
    this.bend('neck01', Y, look * 0.2);
    this.bend('neck03', Y, look * 0.2);
    this.bend('head', Y, look * 0.28);
    this.bend('head', X, this.nod + breath * 0.004 + flinch * 0.3);
  }

  /** @returns {{point:THREE.Vector3, distance:number, head:boolean}|null} where a shot meets him */
  hitBy(ray) {
    let found = null;
    const point = new THREE.Vector3();
    for (const { sphere, head } of this.parts) {
      if (!ray.intersectSphere(sphere, point)) continue;
      const distance = point.distanceTo(ray.origin);
      if (!found || distance < found.distance) found = { point: point.clone(), distance, head };
    }
    return found;
  }

  struck(ray, hard) {
    const side = this.root.worldToLocal(ray.direction.clone().multiplyScalar(5).add(this.root.position)).x;
    this.flinch = Math.min(1.3, this.flinch + (hard ? 0.9 : 0.6));
    this.flinchSide = side > 0 ? 1 : -1;
  }
}
