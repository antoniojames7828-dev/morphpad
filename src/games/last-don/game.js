import * as THREE from 'three';
import { Weapon, MODE_LABELS } from '../controller-test/Weapon.js';
import { Effects } from '../controller-test/effects.js';
import { AutoFire } from '../../engine/AutoFire.js';
import { HitSound } from '../../engine/HitSound.js';
import { disposeScene } from '../../engine/dispose.js';
import { timeFrames, warmUp } from '../../engine/quality.js';
import { figureLights, quickFigure } from './figure.js';
import { buildHarbour, lamps, loadModel } from './harbour.js';
import { Mirror } from './mirror.js';
import { Player } from './Player.js';
import { Rain } from './rain.js';
import { Soldier } from './Soldier.js';
import { Sounds } from './sounds.js';
import { BOXES, SOLDIER } from './map.js';
import soldierUrl from './assets/soldier.glb?url';
import weaponUrl from './assets/weapon.glb?url';

const HIP_FOV = 62;
const AIM_FOV = 44;
const WEAPON_FOV = 50;
const RADIANS_PER_PIXEL = 0.0052;
/** Where the rifle sits: at the hip, and with the sight in front of the eye. */
const HIP = new THREE.Vector3(0.104, -0.172, -0.335);
const SIGHT = 0.1055;
const AIMED = new THREE.Vector3(0, -SIGHT, -0.215);
const MUZZLE = new THREE.Vector3(0, 0.028, 0.57);
const EJECT = new THREE.Vector3(-0.03, 0.035, 0.03);
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);

class LastDon {
  constructor({ canvas, haptics, settings, simple = false }) {
    this.haptics = haptics;
    this.settings = settings;
    this.simple = simple;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(HIP_FOV, 2, 0.05, 260);
    this.camera.rotation.order = 'YXZ';
    /** The player's own hands and rifle are drawn last, so they never sink into a wall. */
    this.near = new THREE.Scene();
    this.nearCamera = new THREE.PerspectiveCamera(WEAPON_FOV, 2, 0.01, 12);
    this.player = new Player();
    this.weapon = new Weapon({ name: 'Libeccio', round: '5.56x45mm', magazine: 30, reserve: 180, interval: 0.085, reloadTime: 1.7, modes: ['auto', 'single'], kick: 0.0068 });
    this.autoFire = new AutoFire();
    this.hitSound = new HitSound();
    this.sounds = new Sounds();
    this.raycaster = new THREE.Raycaster();
    this.boxes = BOXES.map((box) => new THREE.Box3(new THREE.Vector3(box.x - box.w / 2, box.y, box.z - box.d / 2), new THREE.Vector3(box.x + box.w / 2, box.h, box.z + box.d / 2)));
    this.aim = 0;
    this.recoil = 0;
    this.climb = 0;
    this.flash = 0;
    this.swing = { x: 0, y: 0 };
    this.lean = 0;
    this.slowSeconds = 0;
  }

  async load() {
    const [world, soldier, weapon] = await Promise.all([buildHarbour(this.renderer, this.scene, this.simple), loadModel(soldierUrl), loadModel(weaponUrl)]);
    this.world = world;
    this.rain = new Rain(this.scene, world.shared, this.simple);
    this.effects = new Effects(this.scene, world.spot, { rain: false });
    this.addSoldier(soldier.scene, weapon.scene);
    this.addWeapon(weapon.scene);
    this.mirror = new Mirror();
    this.setMirror();
    return this;
  }

  addSoldier(model, weapon) {
    const rifle = ['gun', 'glass'].map((name) => weapon.getObjectByName(name).clone());
    for (const part of rifle) {
      part.castShadow = part.name === 'gun';
      part.frustumCulled = false;
    }
    this.figures = [];
    this.soldier = new Soldier(model, rifle, SOLDIER);
    this.soldierLight = figureLights();
    this.figures.push([this.soldier.body, this.soldierLight], [rifle[0], this.soldierLight]);
    this.scene.add(this.soldier.root);
    // These lamps light people only: everything else has them baked in.
    const target = this.soldier.root.position.clone().setY(1);
    this.lights = [0, 2].map((index) => {
      const { place, post } = lamps[index];
      const light = new THREE.SpotLight(post ? '#ffab6b' : '#ffb880', post ? 95 : 60, 0, 0.5, 0.6, 2);
      light.position.copy(place);
      light.target.position.copy(target);
      this.scene.add(light, light.target);
      return light;
    });
    // The grey evening sky over the sea, again for people only.
    const evening = new THREE.DirectionalLight('#8fa9c4', 1.7);
    evening.position.set(5, 6, 6);
    this.scene.add(evening, new THREE.DirectionalLight('#ffb987', 0.35));
    // The same lamps for the quick surfaces.
    this.lights.forEach((light, index) => {
      const way = light.position.clone().sub(target);
      this.soldierLight.lampColor.value[index].copy(light.color).multiplyScalar(light.intensity / way.lengthSq() / Math.PI);
      this.soldierLight.lampWay.value[index].copy(way.normalize());
    });
    this.soldierLight.eveningWay.value.copy(evening.position).normalize();
    this.soldierLight.eveningColor.value.copy(evening.color).multiplyScalar(evening.intensity / Math.PI);
    const [post] = this.lights;
    post.angle = 0.32;
    post.castShadow = !this.simple;
    post.shadow.mapSize.set(1024, 1024);
    post.shadow.camera.near = 1;
    post.shadow.camera.far = 16;
    post.shadow.bias = -0.0006;
    post.shadow.normalBias = 0.012;
    post.shadow.radius = 2.5;
    this.renderer.shadowMap.enabled = !this.simple;
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.6, depthWrite: false }));
    this.shade.position.set(target.x - 2, 0.006, target.z - 1.5);
    this.shade.receiveShadow = true;
    this.shade.visible = !this.simple;
    // A dark touch where the boots stand, on every phone.
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.world.spot, color: '#000000', transparent: true, opacity: 0.75, depthWrite: false }));
    this.contact.position.set(target.x, 0.008, target.z);
    this.scene.add(this.shade, this.contact);
  }

  addWeapon(model) {
    const environment = this.world.environment.texture;
    this.near.environment = environment;
    this.hands = new THREE.Group();
    this.hold = new THREE.Group();
    this.hold.rotation.y = Math.PI;
    for (const name of ['gun', 'glass', 'arms']) {
      const part = model.getObjectByName(name);
      part.frustumCulled = false;
      this.hold.add(part);
      if (name === 'glass') part.material = new THREE.MeshStandardMaterial({ color: '#16211f', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, envMapIntensity: 2, depthWrite: false });
    }
    this.handLight = figureLights();
    for (const name of ['gun', 'arms']) this.figures.push([this.hold.getObjectByName(name), this.handLight]);
    if (this.simple) this.useQuickFigures();
    this.hands.add(this.hold);
    this.near.add(this.hands);
    this.dot = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { seen: { value: 0 } },
      vertexShader: 'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 at; uniform float seen; void main() { float d = length(at); float ring = smoothstep(0.05, 0.02, abs(d - 0.86)); float point = smoothstep(0.10, 0.05, d); gl_FragColor = vec4(1.0, 0.12, 0.06, (ring * 0.75 + point) * seen); }',
    }));
    this.dot.renderOrder = 5;
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.effects.flareMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    this.flare.position.copy(MUZZLE);
    this.flare.visible = false;
    this.hold.add(this.flare);
    this.key = new THREE.DirectionalLight('#ffa35c', 1);
    this.fill = new THREE.HemisphereLight('#8ea6bd', '#3a2c20', 0.5);
    this.burst = new THREE.PointLight('#ffb25e', 0, 4, 2);
    this.burst.position.set(0.05, 0.05, -0.75);
    this.near.add(this.key, this.key.target, this.fill, this.burst, this.dot);
  }

  setMirror() {
    const { world } = this;
    world.shared.mirror.value = this.mirror.target.texture;
    if (this.simple) return;
    for (const mesh of world.grounds) mesh.material.defines.MIRROR = 1;
  }

  useQuickFigures() {
    for (const [mesh, light] of this.figures) mesh.material = quickFigure(mesh.material, light);
  }

  /** For slower phones: the same place with cheaper surfaces, no moving shadow and less rain. */
  simplify() {
    if (this.simple) return;
    this.simple = true;
    for (const mesh of this.world.surfaces) {
      const old = mesh.material;
      mesh.material = mesh.userData.quick();
      old.dispose();
    }
    this.useQuickFigures();
    this.lights[0].castShadow = false;
    this.renderer.shadowMap.enabled = false;
    this.shade.visible = false;
    this.scene.remove(this.rain.group);
    disposeScene(this.rain.group);
    this.rain = new Rain(this.scene, this.world.shared, true);
    this.scene.traverse((object) => { if (object.isMesh) object.material.needsUpdate = true; });
    if (this.width) this.resize(this.width, this.height, this.renderer.getPixelRatio());
  }

  resize(width, height, pixelRatio) {
    Object.assign(this, { width, height });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    for (const camera of [this.camera, this.nearCamera]) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.mirror.resize(size.x, size.y, this.simple ? 0.3 : 0.42);
    this.world.shared.mirrorSize.value.copy(size);
  }

  async prepare() {
    this.placeCamera(0, false);
    this.soldier.update(0, this.camera.position);
    const scenes = [[this.scene, this.camera], [this.near, this.nearCamera]];
    for (const [scene, camera] of scenes) {
      const finish = await warmUp(this.renderer, scene, camera);
      finish();
    }
    this.draw();
  }

  measure() {
    return timeFrames(this.renderer, () => this.draw());
  }

  draw() {
    const { renderer } = this;
    const { place, power } = this.world.flash;
    place.value.copy(this.effects.light.position);
    power.value = this.effects.light.intensity * 0.35;
    this.soldierLight.flashPlace.value.copy(place.value);
    this.soldierLight.flashPower.value = power.value;
    // On slower phones the reflections are renewed every second frame.
    this.turnOfMirror = !this.turnOfMirror;
    if (!this.simple || this.turnOfMirror) this.mirror.render(renderer, this.scene, this.camera, [...this.world.grounds, this.shade, this.contact, this.rain.group]);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.clearDepth();
    renderer.render(this.near, this.nearCamera);
  }

  frame(seconds, input, performanceNow) {
    this.sounds.resume();
    const { player } = this;
    const speed = RADIANS_PER_PIXEL * this.settings.lookSpeed * (this.camera.fov / HIP_FOV);
    player.turn(input.look.x, input.look.y, speed, this.settings.invertLook);
    this.swing.x += (Math.max(-1, Math.min(1, input.look.x * 0.05)) - this.swing.x) * ease(9, seconds);
    this.swing.y += (Math.max(-1, Math.min(1, input.look.y * 0.05)) - this.swing.y) * ease(9, seconds);
    this.lean += (input.move.x - this.lean) * ease(6, seconds);
    const { steps, landed } = player.update(seconds, input, this.aim);
    if (steps || landed) this.sounds.step(player.running || landed);
    this.keepApart();

    this.aimCamera();
    const hit = this.useWeapon(seconds, input);
    this.placeCamera(seconds, input.held.has('aim'));
    this.world.shared.time.value = (this.world.shared.time.value + seconds) % 3600;
    this.world.dome.material.uniforms.time.value = this.world.shared.time.value;
    this.world.dome.position.copy(this.camera.position);
    this.rain.update(this.camera);
    this.soldier.update(seconds, this.camera.position);
    this.effects.update(seconds, this.camera);
    this.watchSpeed(performanceNow);
    this.draw();
    return this.hud(hit, performanceNow);
  }

  /** The soldier is solid too. */
  keepApart() {
    const { position } = this.player;
    const dx = position.x - SOLDIER.x;
    const dz = position.z - SOLDIER.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= 0.85 || distance === 0 || position.y > 1.7) return;
    position.x = SOLDIER.x + (dx / distance) * 0.85;
    position.z = SOLDIER.z + (dz / distance) * 0.85;
  }

  watchSpeed({ fps, scale, elapsed }) {
    if (this.simple) return;
    this.slowSeconds = scale <= 0.66 && fps < 45 ? this.slowSeconds + elapsed : 0;
    if (this.slowSeconds >= 3) this.simplify();
  }

  aimCamera() {
    const { player, camera } = this;
    camera.position.set(player.position.x, player.position.y + player.eye, player.position.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    camera.updateMatrixWorld();
  }

  /** What a ray meets first: the soldier, a wall, the ground or the sea. */
  trace(ray) {
    let best = { distance: 90, point: ray.at(90, new THREE.Vector3()), kind: 'air' };
    const point = new THREE.Vector3();
    for (let i = 0; i < this.boxes.length; i += 1) {
      if (!ray.intersectBox(this.boxes[i], point)) continue;
      const distance = point.distanceTo(ray.origin);
      if (distance > 0.01 && distance < best.distance) best = { distance, point: point.clone(), kind: BOXES[i].kind };
    }
    if (ray.direction.y < 0) {
      for (const [height, kind] of [[0, 'ground'], [-1.65, 'sea']]) {
        const distance = (height - ray.origin.y) / ray.direction.y;
        ray.at(distance, point);
        if (distance < best.distance && (point.x < 6.95) === (kind === 'ground')) best = { distance, point: point.clone(), kind };
      }
    }
    const man = this.soldier.hitBy(ray);
    return man && man.distance < best.distance ? { ...man, kind: 'soldier' } : best;
  }

  useWeapon(seconds, input) {
    const { weapon } = this;
    if (input.pressed.has('mode') && weapon.nextMode()) this.sounds.empty();
    if (input.pressed.has('reload') && weapon.reload()) this.sounds.reload();
    const wasReloading = weapon.reloading > 0;
    this.raycaster.setFromCamera({ x: 0, y: 0 }, this.camera);
    const auto = this.autoFire.update(seconds, {
      on: this.settings.autoFire && !this.player.running,
      onTarget: this.settings.autoFire && this.trace(this.raycaster.ray).kind === 'soldier',
    });
    const shots = weapon.update(seconds, { held: auto || input.held.has('fire'), pressed: auto || input.pressed.has('fire') });
    if (!wasReloading && weapon.reloading > 0 && !input.pressed.has('reload')) this.sounds.reload();
    if (weapon.reserve === 0) weapon.reserve = weapon.magazine * 6;
    let hit = false;
    for (let i = 0; i < shots; i += 1) hit = this.shoot() || hit;
    if (shots) this.haptics(hit ? 'hit' : 'shot');
    return hit;
  }

  shoot() {
    const { effects, camera, aim } = this;
    this.sounds.shot();
    const spread = 0.004 + (1 - aim) * (this.player.stance === 'stand' ? 0.014 : 0.009);
    this.raycaster.setFromCamera({ x: (Math.random() - 0.5) * spread * 2, y: (Math.random() - 0.5) * spread * 2 }, camera);
    const { ray } = this.raycaster;
    const found = this.trace(ray);
    // The rifle is drawn with its own lens; this is where its muzzle seems to be.
    const muzzle = camera.localToWorld(new THREE.Vector3(0.10 * (1 - aim), -0.10 - 0.02 * aim, -0.95));
    if (found.distance > 3) effects.tracer(muzzle, found.point);
    effects.glow(muzzle, 9, 32);
    effects.smoke(muzzle, { from: 0.05, to: 0.42, span: 0.5, strength: 0.10, rise: 0.3, color: '#8d8f92' });
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    effects.shell(camera.localToWorld(new THREE.Vector3(0.16 * (1 - aim) + 0.05, -0.17, -0.72)), right.multiplyScalar(2.1 + Math.random()).add(new THREE.Vector3(0, 1.3 + Math.random(), 0)));
    this.flare.material.rotation = Math.random() * 6;
    this.flare.scale.setScalar((0.17 + Math.random() * 0.1) * (1 - aim * 0.4));
    this.flash = 0.035;
    this.burst.intensity = 2.4;
    const rise = this.weapon.kick * (1 - aim * 0.45) * (this.player.stance === 'stand' ? 1 : 0.75);
    this.player.pitch = Math.min(1.35, this.player.pitch + rise);
    this.climb = Math.min(0.07, this.climb + rise);
    this.player.yaw += (Math.random() - 0.5) * this.weapon.kick * 0.8;
    this.recoil = Math.min(1, this.recoil + 0.5);
    const back = ray.direction.clone().multiplyScalar(-0.5);
    if (found.kind === 'sea' || found.kind === 'ground') effects.smoke(found.point, { from: 0.06, to: found.kind === 'sea' ? 0.9 : 0.5, span: 0.45, strength: 0.4, rise: 1.4, color: '#a9bac6' });
    if (found.kind === 'wall' || found.kind === 'cover') {
      effects.spray(found.point, back, 8, 3);
      effects.smoke(found.point, { from: 0.06, to: 0.55, span: 0.7, strength: 0.3, rise: 0.2, color: '#8d867b' });
    }
    if (found.kind !== 'soldier') return false;
    effects.smoke(found.point, { from: 0.05, to: 0.35, span: 0.4, strength: 0.35, rise: 0.1, color: '#5f6360' });
    this.soldier.struck(ray);
    this.hitSound.play();
    return true;
  }

  placeCamera(seconds, aiming) {
    const { player, camera } = this;
    this.aim += ((aiming && !player.running && this.weapon.reloading <= 0 ? 1 : 0) - this.aim) * ease(13, seconds);
    this.recoil *= 1 - ease(15, seconds);
    const settle = this.climb * ease(6, seconds);
    this.climb -= settle;
    player.pitch = Math.max(-1.35, player.pitch - settle);
    this.flash -= seconds;
    this.flare.visible = this.flash > 0;
    this.burst.intensity *= Math.exp(-38 * seconds);
    const { aim } = this;
    const fov = HIP_FOV + (AIM_FOV - HIP_FOV) * aim;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const walk = (player.stride / 0.82) * Math.PI;
    const pace = Math.min(1, Math.hypot(player.velocity.x, player.velocity.z) / 3.5);
    this.aimCamera();
    camera.position.y += Math.abs(Math.sin(walk)) * 0.032 * pace * (1 - aim * 0.7) - player.landing * 0.12;
    camera.rotation.z = Math.sin(walk) * 0.003 * pace - this.lean * 0.006;
    camera.updateMatrixWorld();
    this.holdWeapon(walk, pace, aim);
  }

  holdWeapon(walk, pace, aim) {
    const loose = 1 - aim * 0.88;
    const clock = this.world.shared.time.value;
    const reload = this.weapon.reloading > 0 ? Math.sin((this.weapon.reloading / this.weapon.reloadTime) * Math.PI) : 0;
    this.run = (this.run ?? 0) + ((this.player.running ? 1 : 0) - (this.run ?? 0)) * 0.16;
    const { run } = this;
    this.hands.position.lerpVectors(HIP, AIMED, aim);
    this.hands.position.x += (Math.sin(walk) * 0.010 * pace - this.swing.x * 0.022) * loose - run * 0.03;
    this.hands.position.y += (-Math.abs(Math.cos(walk)) * 0.010 * pace + Math.sin(clock * 1.5) * 0.0016 + this.swing.y * 0.014) * loose - reload * 0.085 - run * 0.05 - this.player.landing * 0.05;
    this.hands.position.z += this.recoil * (0.030 - 0.012 * aim);
    this.hands.rotation.set(
      this.recoil * 0.030 * loose - reload * 0.34 - run * 0.34 - this.swing.y * 0.05 * loose,
      -this.swing.x * 0.07 * loose + run * 0.62 + (1 - aim) * 0.045,
      -this.lean * 0.045 * loose + reload * 0.42 + run * 0.12 - (1 - aim) * 0.03,
    );
    const seen = Math.max(0, (aim - 0.75) * 4);
    this.dot.visible = seen > 0;
    this.dot.material.uniforms.seen.value = seen;
    this.dot.position.set(this.hands.position.x, this.hands.position.y + SIGHT, -9);
    this.lightHands();
  }

  /** The lamp that shines most on the player lights his rifle and sleeves. */
  lightHands() {
    const { camera, key } = this;
    const sum = new THREE.Vector3();
    let total = 0;
    for (const { place, post } of lamps) {
      const way = place.clone().sub(camera.position);
      const strength = (post ? 30 : 15) / (1.5 + way.lengthSq());
      total += strength;
      sum.addScaledVector(way.normalize(), strength);
    }
    sum.normalize().applyQuaternion(camera.quaternion.clone().invert());
    key.position.copy(sum);
    key.intensity = Math.min(3.4, 0.35 + total * 1.25);
    if (!this.simple) return;
    const light = this.handLight;
    light.lampWay.value[0].copy(sum);
    light.lampColor.value[0].copy(key.color).multiplyScalar(key.intensity / Math.PI);
    const turned = camera.quaternion.clone().invert();
    light.upWay.value.set(0, 1, 0).applyQuaternion(turned);
    light.eveningWay.value.copy(this.soldierLight.eveningWay.value).applyQuaternion(turned);
    light.flashPlace.value.copy(this.burst.position);
    light.flashPower.value = this.burst.intensity * 0.35;
  }

  hud(hit, { fps }) {
    const { player, weapon } = this;
    const heading = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const near = Math.hypot(SOLDIER.x - player.position.x, SOLDIER.z - player.position.z);
    return {
      hit,
      heading,
      objective: { bearing: (Math.atan2(SOLDIER.x - player.position.x, player.position.z - SOLDIER.z) * 180) / Math.PI, text: `Soldier - ${Math.round(near)}m` },
      pings: [],
      map: { x: player.position.x, z: player.position.z, heading, walls: BOXES, dots: [{ x: SOLDIER.x, z: SOLDIER.z, color: '#4ade80' }] },
      health: 100,
      ammo: weapon.ammo,
      magazine: weapon.magazine,
      reserve: weapon.reserve,
      ammoNote: weapon.reloading > 0 ? 'Reloading' : weapon.round,
      fireMode: MODE_LABELS[weapon.mode],
      active: [player.stance, ...(this.aim > 0.5 ? ['aim'] : [])],
      aiming: this.aim > 0.5,
      viewers: null,
      signal: fps ? `${Math.round(fps)} FPS${this.simple ? ' · light' : ''}` : '',
    };
  }

  pause() {
    this.sounds.pause();
  }

  destroy() {
    this.hitSound.destroy();
    this.sounds.destroy();
    this.mirror?.destroy();
    this.world?.textures.forEach((texture) => texture.dispose());
    this.world?.environment.dispose();
    disposeScene(this.scene);
    disposeScene(this.near);
    this.renderer.dispose();
  }
}

export async function create(options) {
  const game = new LastDon(options);
  try {
    return await game.load();
  } catch (error) {
    game.destroy();
    throw error;
  }
}
