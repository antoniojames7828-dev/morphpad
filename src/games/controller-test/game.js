import * as THREE from 'three';
import { Weapon, MODE_LABELS } from './Weapon.js';
import { Checklist, shooterTogether } from '../../engine/Checklist.js';
import { disposeScene } from '../../engine/dispose.js';
import { AutoFire } from '../../engine/AutoFire.js';
import { HitSound } from '../../engine/HitSound.js';
import { timeFrames, warmUp } from '../../engine/quality.js';
import { pushOut, groundUnder } from './physics.js';
import { BOXES } from './map.js';
import { buildRuin } from './ruin.js';
import { buildWeapons } from './weaponModels.js';
import { Effects } from './effects.js';

const CHECKS = [
  ['move', 'Move'], ['look', 'Look'], ['run', 'Run'], ['fire', 'Fire'], ['aim', 'Aim'],
  ['jump', 'Jump'], ['crouch', 'Crouch'], ['kneel', 'Kneel'], ['stand', 'Stand'], ['reload', 'Reload'],
  ['mode', 'Fire mode'], ['grenade', 'Grenade'], ['swap', 'Swap'],
];
const BODY_RADIUS = 0.4;
const EYE = { stand: 1.68, crouch: 1.15, kneel: 0.9 };
const SPEED = { stand: 4.6, crouch: 2.4, kneel: 1.5 };
const RUN_SPEED = 7.2;
const GRAVITY = 20;
const JUMP_SPEED = 7.2;
const HIP_FOV = 58;
const AIM_FOV = 40;
const TARGET_RETURN = 3;
const GRENADES = 4;
const RADIANS_PER_PIXEL = 0.0052;
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);

class ControllerTest {
  constructor({ canvas, overlay, haptics, settings, simple = false }) {
    this.haptics = haptics;
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(HIP_FOV, 2, 0.03, 220);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.world = buildRuin(this.renderer, this.scene, { light: simple });
    // Nothing that casts a shadow moves, so the shadows are drawn only once.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.targets = this.world.targets;
    this.solid = [this.world.solid, this.world.floor, ...this.targets.map((target) => target.disc)];
    this.effects = new Effects(this.scene, this.world.soft);
    this.hands = buildWeapons(this.effects.flareMap);
    this.hands.forEach(({ group }, index) => { group.visible = index === 0; this.camera.add(group); });

    this.weapons = [
      new Weapon({ name: 'Rifle', round: '5.56x45mm', magazine: 30, reserve: 180, interval: 0.095, reloadTime: 1.5, modes: ['auto', 'burst', 'single'], kick: 0.006 }),
      new Weapon({ name: 'Pistol', round: '9x19mm', magazine: 12, reserve: 72, interval: 0.14, reloadTime: 1.1, modes: ['single'], kick: 0.013 }),
    ];
    this.weaponIndex = 0;
    this.position = new THREE.Vector3(-1, 0, 10);
    this.fallSpeed = 0;
    this.onGround = true;
    this.yaw = 0;
    this.pitch = 0;
    this.stance = 'stand';
    this.eye = EYE.stand;
    this.aim = 0;
    this.recoil = 0;
    this.climb = 0;
    this.swapTime = 0;
    this.stride = 0;
    this.flashTime = 0;
    this.health = 100;
    this.sinceHurt = 99;
    this.ping = null;
    this.ray = new THREE.Raycaster();
    this.buildPools();
    this.slowSeconds = 0;
    this.simple = simple;
    this.autoFire = new AutoFire();
    this.discs = this.targets.map((target) => target.disc);
    this.hitSound = new HitSound();
    this.checklist = new Checklist({ checks: CHECKS, label: 'Move, look and fire together', together: shooterTogether() });
    overlay.append(this.checklist.element);
  }

  /** Everything short-lived is made once here and reused. */
  buildPools() {
    const shell = new THREE.SphereGeometry(0.045, 14, 10).scale(1, 1.25, 1);
    const shellMaterial = new THREE.MeshStandardMaterial({ color: '#4a5038', roughness: 0.6, metalness: 0.3 });
    this.grenades = Array.from({ length: GRENADES }, () => {
      const grenade = this.pooled(new THREE.Mesh(shell, shellMaterial));
      grenade.velocity = new THREE.Vector3();
      return grenade;
    });
  }

  pooled(mesh) {
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, life: 0 };
  }

  get weapon() {
    return this.weapons[this.weaponIndex];
  }

  resize(width, height, pixelRatio) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Everything is drawn once before play, so nothing has to be prepared during it. */
  async prepare() {
    this.placeCamera(0, { held: new Set() });
    const finish = await warmUp(this.renderer, this.scene, this.camera);
    finish();
  }

  /** Milliseconds a frame takes at the current size. */
  measure() {
    return timeFrames(this.renderer, () => this.renderer.render(this.scene, this.camera));
  }

  simplify() {
    if (this.simple) return;
    this.simple = true;
    this.world.simplify();
  }

  frame(seconds, input, performanceNow) {
    const check = this.checklist;
    this.look(input);
    this.changeStance(input);
    this.move(seconds, input);
    const hit = this.useWeapon(seconds, input);
    if (input.pressed.has('grenade') && this.throwGrenade()) check.mark('grenade');
    const blastHit = this.updateGrenades(seconds);
    this.updateEffects(seconds);
    this.updateHealth(seconds);
    this.placeCamera(seconds, input);
    check.update(seconds, input, { ...performanceNow, simple: this.simple });
    this.watchSpeed(performanceNow);
    this.renderer.render(this.scene, this.camera);
    if (hit || blastHit) this.hitSound.play();
    return this.hud(hit || blastHit, performanceNow);
  }

  /** If the lowest resolution is still too slow, switch to simpler surfaces. */
  watchSpeed({ fps, scale, elapsed }) {
    if (this.simple) return;
    this.slowSeconds = scale <= 0.66 && fps < 45 ? this.slowSeconds + elapsed : 0;
    if (this.slowSeconds >= 3) this.simplify();
  }

  look(input) {
    if (input.look.x === 0 && input.look.y === 0) return;
    const zoom = this.camera.fov / HIP_FOV;
    const speed = RADIANS_PER_PIXEL * this.settings.lookSpeed * zoom;
    this.yaw -= input.look.x * speed;
    this.pitch -= input.look.y * speed * (this.settings.invertLook ? -1 : 1);
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    this.checklist.mark('look');
  }

  changeStance(input) {
    const check = this.checklist;
    if (input.pressed.has('crouch')) {
      this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
      check.mark('crouch');
    }
    if (input.pressed.has('kneel')) {
      this.stance = 'kneel';
      check.mark('kneel');
    }
    if (input.pressed.has('stand')) {
      this.stance = 'stand';
      check.mark('stand');
    }
    if (input.pressed.has('jump') && this.onGround) {
      this.stance = 'stand';
      this.fallSpeed = JUMP_SPEED;
      this.onGround = false;
      check.mark('jump');
    }
  }

  move(seconds, input) {
    const { x, y, sprint } = input.move;
    this.running = sprint && !input.held.has('aim') && !input.held.has('fire');
    if (this.running) this.stance = 'stand';
    const speed = (this.running ? RUN_SPEED : SPEED[this.stance]) * (1 - this.aim * 0.4);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    this.position.x += (x * cos - y * sin) * speed * seconds;
    this.position.z += (-x * sin - y * cos) * speed * seconds;
    if (x || y) {
      this.checklist.mark('move');
      if (this.running) this.checklist.mark('run');
      if (this.onGround) this.stride += speed * Math.hypot(x, y) * seconds;
    }
    pushOut(this.position, BODY_RADIUS, BOXES);

    const ground = groundUnder(this.position.x, this.position.z, this.position.y, BOXES);
    if (this.onGround && this.position.y > ground + 0.01) this.onGround = false;
    if (!this.onGround) {
      this.fallSpeed -= GRAVITY * seconds;
      this.position.y += this.fallSpeed * seconds;
      if (this.position.y <= ground && this.fallSpeed <= 0) {
        this.position.y = ground;
        this.fallSpeed = 0;
        this.onGround = true;
      }
    }
  }

  useWeapon(seconds, input) {
    const check = this.checklist;
    if (input.pressed.has('swap')) {
      this.weapon.holster();
      this.weaponIndex = 1 - this.weaponIndex;
      this.hands.forEach(({ group }, index) => { group.visible = index === this.weaponIndex; });
      this.swapTime = 0.3;
      check.mark('swap');
    }
    if (input.pressed.has('mode') && this.weapon.nextMode()) check.mark('mode');
    if (input.pressed.has('reload')) {
      this.weapon.reload();
      check.mark('reload');
    }
    if (input.held.has('aim')) check.mark('aim');
    this.swapTime = Math.max(0, this.swapTime - seconds);
    if (this.swapTime > 0) return false;
    const auto = this.autoFire.update(seconds, { on: this.settings.autoFire && !this.running, onTarget: this.settings.autoFire && this.onTarget() });
    const shots = this.weapon.update(seconds, { held: auto || input.held.has('fire'), pressed: auto || input.pressed.has('fire') });
    // The test range never runs dry.
    if (this.weapon.reserve === 0) this.weapon.reserve = this.weapon.magazine * 6;
    let hit = false;
    for (let i = 0; i < shots; i += 1) hit = this.shoot() || hit;
    if (shots) {
      check.mark('fire');
      if (this.weapon.mode === 'auto') this.haptics('shot');
    }
    return hit;
  }

  /** Aim from exactly where the player is now, not where the last frame was drawn. */
  aimCamera() {
    this.camera.position.set(this.position.x, this.position.y + this.eye, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.camera.updateMatrixWorld();
  }

  /** Whether a standing target is under the crosshair, with nothing in front of it. */
  onTarget() {
    this.aimCamera();
    this.ray.setFromCamera({ x: 0, y: 0 }, this.camera);
    // The few targets first: most of the time that settles it.
    if (this.ray.intersectObjects(this.discs, false).length === 0) return false;
    const [found] = this.ray.intersectObjects(this.solid, false);
    return this.targets.some((target) => target.disc === found.object && target.down === 0);
  }

  shoot() {
    this.aimCamera();
    const spread = 0.006 + (1 - this.aim) * 0.012;
    this.ray.setFromCamera({ x: (Math.random() - 0.5) * spread * 2, y: (Math.random() - 0.5) * spread * 2 }, this.camera);
    const [found] = this.ray.intersectObjects(this.solid, false);
    const end = found ? found.point : this.ray.ray.at(80, new THREE.Vector3());

    const hand = this.hands[this.weaponIndex];
    const muzzle = hand.flash.getWorldPosition(new THREE.Vector3());
    this.effects.tracer(muzzle, end);
    this.effects.glow(muzzle, 14, 34);
    this.effects.smoke(muzzle, { from: 0.06, to: 0.5, span: 0.55, strength: 0.16, rise: 0.35 });
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.effects.shell(hand.group.localToWorld(hand.eject.clone()), right.multiplyScalar(1.6 + Math.random()).add(new THREE.Vector3(0, 1.5 + Math.random(), 0)));
    hand.flash.material.rotation = Math.random() * 6;
    hand.flash.scale.setScalar((0.2 + Math.random() * 0.12) * (1 - this.aim * 0.45));

    const rise = this.weapon.kick * (1 - this.aim * 0.5);
    this.pitch = Math.min(1.45, this.pitch + rise);
    this.climb = Math.min(0.06, this.climb + rise);
    this.yaw += (Math.random() - 0.5) * this.weapon.kick * 0.7;
    this.recoil = Math.min(1, this.recoil + 0.45);
    this.flashTime = 0.04;
    if (!found) return false;
    const away = this.ray.ray.direction.clone().multiplyScalar(-0.5);
    this.effects.spray(end, away, 9, 3.2);
    this.effects.smoke(end, { from: 0.1, to: 0.95, span: 0.9, strength: 0.42, rise: 0.25, color: '#9a958a' });
    const target = this.targets.find((candidate) => candidate.disc === found.object);
    return target ? this.dropTarget(target) : false;
  }

  dropTarget(target) {
    if (target.down > 0) return false;
    target.down = TARGET_RETURN;
    this.haptics('hit');
    return true;
  }

  throwGrenade() {
    const grenade = this.grenades.find((candidate) => candidate.life <= 0);
    if (!grenade) return false;
    const flat = Math.cos(this.pitch);
    const direction = new THREE.Vector3(-Math.sin(this.yaw) * flat, Math.sin(this.pitch), -Math.cos(this.yaw) * flat);
    grenade.mesh.position.set(this.position.x, this.position.y + this.eye, this.position.z).addScaledVector(direction, 0.5);
    grenade.velocity.copy(direction).multiplyScalar(14);
    grenade.velocity.y += 4;
    grenade.life = 1.8;
    grenade.mesh.visible = true;
    return true;
  }

  updateGrenades(seconds) {
    let hit = false;
    this.ping = null;
    for (const grenade of this.grenades) {
      const { mesh, velocity } = grenade;
      if (grenade.life > 0) {
        grenade.life -= seconds;
        velocity.y -= GRAVITY * seconds;
        mesh.position.addScaledVector(velocity, seconds);
        const before = { x: mesh.position.x, z: mesh.position.z };
        pushOut(mesh.position, 0.05, BOXES, 0.05);
        if (mesh.position.x !== before.x) velocity.x *= -0.4;
        if (mesh.position.z !== before.z) velocity.z *= -0.4;
        const ground = groundUnder(mesh.position.x, mesh.position.z, mesh.position.y, BOXES) + 0.05;
        if (mesh.position.y < ground) {
          mesh.position.y = ground;
          velocity.set(velocity.x * 0.6, Math.abs(velocity.y) * 0.35, velocity.z * 0.6);
        }
        this.ping = mesh.position;
        if (grenade.life <= 0) hit = this.explode(grenade) || hit;
      }
    }
    return hit;
  }

  explode({ mesh }) {
    mesh.visible = false;
    const centre = mesh.position.clone();
    centre.y += 0.3;
    this.effects.glow(centre, 420, 8);
    this.effects.spray(centre, new THREE.Vector3(0, 0.6, 0), 80, 9);
    for (let i = 0; i < 7; i += 1) {
      const place = centre.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5));
      this.effects.smoke(place, i < 2
        ? { from: 0.8, to: 2.6, span: 0.3, strength: 1, rise: 1, color: '#ffc069' }
        : { from: 0.7, to: 3.6 + Math.random() * 1.6, span: 1.8 + Math.random(), strength: 0.75, rise: 0.8, color: '#5d5953' });
    }
    this.haptics('blast');
    const distance = Math.hypot(this.position.x - mesh.position.x, this.position.y + 0.9 - mesh.position.y, this.position.z - mesh.position.z);
    if (distance < 5) {
      // Practice only: it stings, but nobody is knocked out on the test range.
      this.health = Math.max(5, this.health - (5 - distance) * 18);
      this.sinceHurt = 0;
    }
    let hit = false;
    for (const target of this.targets) {
      if (Math.hypot(target.x - mesh.position.x, target.z - mesh.position.z) < 4.5) hit = this.dropTarget(target) || hit;
    }
    return hit;
  }

  updateEffects(seconds) {
    this.effects.update(seconds, this.camera, this.world.fire);
    for (const target of this.targets) {
      target.down = Math.max(0, target.down - seconds);
      target.fall += ((target.down > 0 ? 1 : 0) - target.fall) * ease(14, seconds);
      target.hinge.rotation.set(-target.fall * 1.5, Math.atan2(this.position.x - target.x, this.position.z - target.z), 0);
    }
    this.flashTime -= seconds;
    this.hands.forEach(({ flash }, index) => { flash.visible = index === this.weaponIndex && this.flashTime > 0; });
  }

  updateHealth(seconds) {
    this.sinceHurt += seconds;
    if (this.sinceHurt > 3) this.health = Math.min(100, this.health + 20 * seconds);
  }

  placeCamera(seconds, input) {
    this.eye += (EYE[this.stance] - this.eye) * ease(14, seconds);
    this.aim += ((input.held.has('aim') ? 1 : 0) - this.aim) * ease(16, seconds);
    this.recoil *= 1 - ease(13, seconds);
    // The muzzle settles back down after the kick.
    const settle = this.climb * ease(7, seconds);
    this.climb -= settle;
    this.pitch = Math.max(-1.45, this.pitch - settle);
    const { camera, aim } = this;
    const fov = HIP_FOV + (AIM_FOV - HIP_FOV) * aim;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const bob = Math.sin(this.stride * 1.9) * 0.022 * (1 - aim);
    camera.position.set(this.position.x, this.position.y + this.eye + bob, this.position.z);
    camera.rotation.set(this.pitch, this.yaw, 0);

    const { group, sight, aimBack } = this.hands[this.weaponIndex];
    const reloadDip = this.weapon.reloading > 0 ? Math.sin((this.weapon.reloading / this.weapon.reloadTime) * Math.PI) : 0;
    const dip = Math.max(reloadDip, this.swapTime / 0.3);
    group.position.set(
      0.105 * (1 - aim) + Math.sin(this.stride * 0.95) * 0.007 * (1 - aim),
      -0.135 * (1 - aim) - sight * aim - dip * 0.16,
      -0.33 + (aimBack + 0.33) * aim + this.recoil * 0.035,
    );
    group.rotation.set(this.recoil * 0.035 * (1 - aim) - dip * 0.7, (1 - aim) * 0.05, this.running ? 0.25 : 0);
  }

  bearingTo(x, z) {
    return (Math.atan2(x - this.position.x, this.position.z - z) * 180) / Math.PI;
  }

  hud(hit, { fps }) {
    let nearest = null;
    let best = Infinity;
    for (const target of this.targets) {
      const distance = Math.hypot(target.x - this.position.x, target.z - this.position.z);
      if (target.down === 0 && distance < best) {
        best = distance;
        nearest = target;
      }
    }
    const heading = (((-this.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const { weapon } = this;
    return {
      hit,
      heading,
      objective: nearest && { bearing: this.bearingTo(nearest.x, nearest.z), text: `Next target - ${Math.round(best)}m` },
      pings: this.ping ? [{ bearing: this.bearingTo(this.ping.x, this.ping.z) }] : [],
      map: {
        x: this.position.x,
        z: this.position.z,
        heading,
        walls: BOXES,
        dots: this.targets.filter((target) => target.down === 0).map(({ x, z }) => ({ x, z, color: '#ff4038' })),
      },
      health: Math.round(this.health),
      ammo: weapon.ammo,
      magazine: weapon.magazine,
      reserve: weapon.reserve,
      ammoNote: weapon.reloading > 0 ? 'Reloading' : weapon.round,
      fireMode: MODE_LABELS[weapon.mode],
      active: [this.stance, ...(this.aim > 0.5 ? ['aim'] : [])],
      aiming: this.aim > 0.5,
      viewers: null,
      signal: fps ? `${Math.round(fps)} FPS` : '',
    };
  }

  destroy() {
    this.hitSound.destroy();
    this.checklist.element.remove();
    disposeScene(this.scene);
    this.world.sky.environment.dispose();
    this.renderer.dispose();
  }
}

export function create(options) {
  return new ControllerTest(options);
}
