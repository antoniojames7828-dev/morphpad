import * as THREE from 'three';

const BREATH = 1.5;
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
/** Where bullets can touch him: bone, size, and how far up from the bone. */
const PARTS = [['head', 0.13, 0.09], ['spine01', 0.2, 0.02], ['spine03', 0.19, 0], ['root', 0.19, 0], ['lowerleg01L', 0.11, 0.1], ['lowerleg01R', 0.11, 0.1], ['footL', 0.1, 0.1], ['footR', 0.1, 0.1]];

/** One soldier on watch: he breathes, shifts his weight, follows the player with his eyes and feels a hit. */
export class Soldier {
  /** @param {THREE.Object3D} model skinned body with its skeleton; @param {THREE.Object3D[]} rifle parts to put in his hands */
  constructor(model, rifle, { x, z, turn }) {
    this.root = new THREE.Group();
    this.root.position.set(x, 0, z);
    this.root.rotation.y = turn;
    this.root.add(model);
    this.bones = {};
    model.traverse((node) => {
      if (node.isBone) this.bones[node.name] = node;
      if (node.isSkinnedMesh) {
        node.frustumCulled = false;
        node.castShadow = true;
        node.receiveShadow = true;
        this.body = node;
      }
      if (node.name === 'hold') this.hold = node;
    });
    for (const part of rifle) this.hold.add(part);
    this.rest = new Map(Object.values(this.bones).map((bone) => [bone, bone.quaternion.clone()]));
    this.root.updateMatrixWorld(true);
    /** Each bone's own rest direction in the body, so turns can be given in body terms. */
    const body = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.frames = new Map(Object.values(this.bones).map((bone) => [bone, body.clone().multiply(bone.parent.getWorldQuaternion(new THREE.Quaternion()))]));
    this.time = 0;
    this.look = 0;
    this.nod = 0;
    this.flinch = 0;
    this.flinchSide = 1;
    this.parts = PARTS.map(([name, size, up]) => ({ bone: this.bones[name], size, up, sphere: new THREE.Sphere() }));
    this.turn = new THREE.Quaternion();
    this.frame = new THREE.Quaternion();
  }

  /** Turns a bone around an axis of the whole body, on top of its rest pose. */
  bend(name, axis, angle) {
    const bone = this.bones[name];
    const frame = this.frames.get(bone);
    this.turn.setFromAxisAngle(axis, angle);
    this.frame.copy(frame).invert().multiply(this.turn).multiply(frame);
    bone.quaternion.premultiply(this.frame);
  }

  update(seconds, eye) {
    this.time += seconds;
    for (const [bone, pose] of this.rest) bone.quaternion.copy(pose);
    const breath = Math.sin(this.time * BREATH);
    const sway = Math.sin(this.time * 0.43) * 0.6 + Math.sin(this.time * 0.29 + 1) * 0.4;
    const from = this.root.position;
    const facing = Math.atan2(eye.x - from.x, eye.z - from.z) - this.root.rotation.y;
    const away = Math.atan2(Math.sin(facing), Math.cos(facing));
    const near = Math.hypot(eye.x - from.x, eye.z - from.z);
    // He watches whoever comes near, as far as a neck turns; otherwise the quay.
    const wanted = near < 9 && Math.abs(away) < 1.9 ? Math.max(-1.15, Math.min(1.15, away)) : Math.sin(this.time * 0.21) * 0.5;
    this.look += (wanted - this.look) * ease(2.6, seconds);
    this.nod += ((near < 9 ? Math.max(-0.25, Math.min(0.25, (1.72 - eye.y) / Math.max(1, near))) : 0) - this.nod) * ease(3, seconds);
    this.flinch *= 1 - ease(7, seconds);

    this.bend('root', Z, sway * 0.008);
    this.bend('upperleg01L', Z, -sway * 0.008);
    this.bend('upperleg01R', Z, -sway * 0.008);
    this.bend('spine03', X, breath * 0.006 - this.flinch * 0.14);
    this.bend('spine02', Y, this.look * 0.16 + this.flinch * this.flinchSide * 0.2);
    this.bend('spine01', X, -breath * 0.011);
    this.bend('spine01', Y, this.look * 0.14);
    this.bend('clavicleL', Z, breath * 0.006);
    this.bend('clavicleR', Z, -breath * 0.006);
    this.bend('neck01', Y, this.look * 0.2);
    this.bend('neck03', Y, this.look * 0.2);
    this.bend('head', Y, this.look * 0.28);
    this.bend('head', X, this.nod + breath * 0.004 + this.flinch * 0.18);
    this.root.updateMatrixWorld(true);
    for (const part of this.parts) {
      part.sphere.radius = part.size;
      part.sphere.center.setFromMatrixPosition(part.bone.matrixWorld).y += part.up;
    }
  }

  /** @returns {{point:THREE.Vector3, distance:number, head:boolean}|null} where a shot meets him */
  hitBy(ray) {
    let found = null;
    const point = new THREE.Vector3();
    for (const part of this.parts) {
      if (!ray.intersectSphere(part.sphere, point)) continue;
      const distance = point.distanceTo(ray.origin);
      if (!found || distance < found.distance) found = { point: point.clone(), distance, head: part.bone.name === 'head' };
    }
    return found;
  }

  struck(ray) {
    const side = this.root.worldToLocal(ray.direction.clone().multiplyScalar(5).add(this.root.position)).x;
    this.flinch = Math.min(1, this.flinch + 0.55);
    this.flinchSide = side > 0 ? 1 : -1;
  }
}
