import * as THREE from 'three';
import { buildRuin } from '../../games/controller-test/ruin.js';
import { buildWeapons } from '../../games/controller-test/weaponModels.js';
import { Effects } from '../../games/controller-test/effects.js';
import { disposeScene } from '../../engine/dispose.js';

const ROUTES = {
  1: [[-1, 9], [0, 3.6], [-3, 0], [-4, -6], [2, -8], [5, -4.5], [5.7, 0.8], [4.6, 3.1], [1, 3.9], [1.5, 9]],
  2: [[6, -13], [1, -15], [-5, -13.5], [-10, -8.5], [-11, 0], [-5, 0.6], [0, -1.4], [3.5, -2.4], [6, -8]],
};
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);
const turn = (from, to) => ((((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

/** The practice ruin, played by a simple computer player. */
export class RuinScene {
  constructor(renderer) {
    this.exposure = 1.3;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(74, 0.5, 0.03, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.world = buildRuin(renderer, this.scene, { light: true });
    this.effects = new Effects(this.scene, this.world.soft);
    this.hands = buildWeapons(this.effects.flareMap);
    for (const { group } of this.hands) this.camera.add(group);
    this.routes = Object.fromEntries(Object.entries(ROUTES).map(([view, points]) => [
      view, new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 1.62, z)), true, 'centripetal'),
    ]));
    this.place = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
  }

  choose(view) {
    this.route = this.routes[view];
    this.length = this.route.getLength();
    this.weapon = view === 1 ? 0 : 1;
    this.hands.forEach(({ group }, index) => { group.visible = index === this.weapon; });
    Object.assign(this, { travelled: 0, yaw: null, pitch: 0, shots: 0, cooldown: 0.8, recoil: 0, flashTime: 0, target: null, stride: 0 });
    for (const target of this.world.targets) target.down = 0;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** The nearest standing target the player is roughly facing. */
  pickTarget(heading) {
    let best = null;
    let nearest = 22;
    for (const target of this.world.targets) {
      const dx = target.x - this.place.x;
      const dz = target.z - this.place.z;
      const distance = Math.hypot(dx, dz);
      if (target.down > 0 || distance > nearest || distance < 2.5) continue;
      if (Math.abs(turn(heading, Math.atan2(-dx, -dz))) > 1.1) continue;
      nearest = distance;
      best = target;
    }
    return best;
  }

  update(seconds) {
    const { camera, effects } = this;
    const aiming = this.target !== null;
    const speed = aiming ? 1.3 : 2.7;
    this.travelled = (this.travelled + speed * seconds) % this.length;
    this.stride += speed * seconds;
    this.route.getPointAt(this.travelled / this.length, this.place);
    this.route.getPointAt(((this.travelled + 2.2) % this.length) / this.length, this.ahead);
    const heading = Math.atan2(this.place.x - this.ahead.x, this.place.z - this.ahead.z);
    if (this.yaw === null) this.yaw = heading;
    if (!this.target || this.target.down > 0) {
      this.pause = (this.pause ?? 0) - seconds;
      this.target = null;
      if (this.pause <= 0) this.target = this.pickTarget(heading);
    }

    let wantYaw = heading;
    let wantPitch = -0.03;
    if (this.target) {
      const dx = this.target.x - this.place.x;
      const dz = this.target.z - this.place.z;
      wantYaw = Math.atan2(-dx, -dz);
      wantPitch = Math.atan2(1.2 - this.place.y, Math.hypot(dx, dz));
    }
    this.yaw += turn(this.yaw, wantYaw) * ease(aiming ? 4.5 : 2.2, seconds);
    this.pitch += (wantPitch - this.pitch) * ease(4, seconds);
    const bob = Math.sin(this.stride * 3.4) * 0.014;
    camera.position.set(this.place.x, this.place.y + bob, this.place.z);
    camera.rotation.set(this.pitch + this.recoil * 0.006, this.yaw, 0);
    camera.updateMatrixWorld();

    const hand = this.hands[this.weapon];
    this.recoil *= 1 - ease(13, seconds);
    hand.group.position.set(0.055 + Math.sin(this.stride * 1.7) * 0.004, -0.155 + bob * 0.3, -0.36 + this.recoil * 0.035);
    hand.group.rotation.set(this.recoil * 0.035, 0.06, 0);

    this.cooldown -= seconds;
    if (this.target && this.cooldown <= 0 && Math.abs(turn(this.yaw, wantYaw)) < 0.03) this.shoot(hand);
    this.flashTime -= seconds;
    hand.flash.visible = this.flashTime > 0;

    for (const target of this.world.targets) {
      target.down = Math.max(0, target.down - seconds);
      target.fall += ((target.down > 0 ? 1 : 0) - target.fall) * ease(14, seconds);
      target.hinge.rotation.set(-target.fall * 1.5, Math.atan2(this.place.x - target.x, this.place.z - target.z), 0);
    }
    effects.update(seconds, camera, this.world.fire);
  }

  shoot(hand) {
    const { effects, target } = this;
    const end = new THREE.Vector3(target.x, 1.2, target.z).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0));
    const muzzle = hand.flash.getWorldPosition(new THREE.Vector3());
    effects.tracer(muzzle, end);
    effects.glow(muzzle, 14, 34);
    effects.smoke(muzzle, { from: 0.06, to: 0.5, span: 0.55, strength: 0.16, rise: 0.35 });
    effects.spray(end, muzzle.clone().sub(end).normalize().multiplyScalar(0.5), 9, 3.2);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    effects.shell(hand.group.localToWorld(hand.eject.clone()), right.multiplyScalar(1.8).add(new THREE.Vector3(0, 2, 0)));
    hand.flash.material.rotation = Math.random() * 6;
    hand.flash.scale.setScalar(0.22 + Math.random() * 0.1);
    this.flashTime = 0.05;
    this.recoil = Math.min(1, this.recoil + 0.5);
    this.shots += 1;
    const burst = this.weapon === 0 ? 4 : 2;
    this.cooldown = this.weapon === 0 ? 0.1 : 0.3;
    if (this.shots >= burst) {
      this.shots = 0;
      target.down = 5;
      this.pause = 1.1;
      this.cooldown = 0.5;
    }
  }

  destroy() {
    disposeScene(this.scene);
    this.world.sky.environment.dispose();
  }
}
