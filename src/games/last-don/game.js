import * as THREE from 'three';
import { Weapon, MODE_LABELS } from '../controller-test/Weapon.js';
import { Effects } from '../controller-test/effects.js';
import { AutoFire } from '../../engine/AutoFire.js';
import { HitSound } from '../../engine/HitSound.js';
import { disposeScene } from '../../engine/dispose.js';
import { timeFrames, warmUp } from '../../engine/quality.js';
import { figureLights, figureMaterial } from './figure.js';
import { buildHarbour, lamps, lightPerson, loadModel, SEA } from './harbour.js';
import { Mirror } from './mirror.js';
import { LOOK_DOWN, Player } from './Player.js';
import { Rain } from './rain.js';
import { EYE_ONLY, Operator } from './Operator.js';
import { OperatorScreen } from './OperatorScreen.js';
import { Patrol } from './Patrol.js';
import { Sounds } from './sounds.js';
import { BOXES, POST } from './map.js';
import { groundUnder } from '../controller-test/physics.js';
import apexUrl from './assets/apex.glb?url';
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
const WEAPON_DEPTH = 0.02;
/** In the player's hands: what is solid, and the glass and fire drawn over everything. */
const SOLID = 0;
const CLEAR = 1;
const LOWEST_SCALE = 0.5;
/** Within this many metres a soldier is drawn with every fold. */
const NEAR = 6.5;
/** The player's own chest is a little behind his eyes, more so when he crouches or looks at his boots. */
const CHEST_BACK = { stand: 0.23, low: 0.30, slide: 0.40, bowed: 0.12 };
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);

class LastDon {
  constructor({ canvas, overlay = null, haptics, settings, simple = false, onLeave = () => {} }) {
    this.overlay = overlay;
    this.onLeave = onLeave;
    this.haptics = haptics;
    this.settings = settings;
    this.simple = simple;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.5;
    this.renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(HIP_FOV, 2, 0.05, 260);
    this.camera.rotation.order = 'YXZ';
    this.camera.layers.enable(EYE_ONLY);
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
    /** This place may be drawn a little coarser than other games, rather than stutter. */
    this.lowestScale = LOWEST_SCALE;
    this.patrol = new Patrol();
    this.pace = [];
  }

  async load() {
    const [world, apex, weapon] = await Promise.all([buildHarbour(this.renderer, this.scene, this.simple), loadModel(apexUrl), loadModel(weaponUrl)]);
    this.world = world;
    this.rain = new Rain(this.scene, world.shared, this.simple);
    this.effects = new Effects(this.scene, world.spot, { rain: false });
    this.addPeople(apex, weapon.scene);
    this.addWeapon(weapon.scene);
    this.mirror = new Mirror();
    this.setMirror();
    if (this.overlay) this.chooseSoldier();
    return this;
  }

  addPeople(apex, weapon) {
    const [gun, glass, far] = ['gun', 'glass', 'gun1'].map((name) => weapon.getObjectByName(name));
    const rifle = { gun, glass, far };
    /** The man on watch, and the player's own body. */
    this.soldier = new Operator(apex, rifle, { second: !this.simple });
    this.body = new Operator(apex, rifle, { own: true, second: !this.simple });
    this.people = [this.soldier, this.body];
    for (const { root, lights } of this.people) {
      this.scene.add(root);
      // The grey evening light from over the sea.
      lights.eveningWay.value.set(0.72, 0.5, 0.42).normalize();
      lights.eveningColor.value.setRGB(0.125, 0.165, 0.215);
      lights.skyColor.value.setRGB(0.085, 0.112, 0.146);
      lights.floorColor.value.setRGB(0.075, 0.050, 0.032);
    }
    this.soldier.lights.faceColor.value.setRGB(0.085, 0.078, 0.070);
    // A dark touch where the boots stand.
    this.contacts = this.people.map(() => {
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.world.spot, color: '#000000', transparent: true, opacity: 0.7, depthWrite: false }));
      contact.layers.set(EYE_ONLY);
      this.scene.add(contact);
      return contact;
    });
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
      if (name === 'glass') part.layers.set(CLEAR);
      if (name === 'glass') part.material = new THREE.MeshStandardMaterial({ color: '#16211f', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0, envMapIntensity: 2, depthWrite: false });
    }
    this.handLight = figureLights();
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
    this.dot.layers.set(CLEAR);
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.effects.flareMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    this.flare.position.copy(MUZZLE);
    this.flare.visible = false;
    this.flare.layers.set(CLEAR);
    this.hold.add(this.flare);
    this.key = new THREE.DirectionalLight('#ffa35c', 1);
    this.fill = new THREE.HemisphereLight('#8ea6bd', '#3a2c20', 0.5);
    this.burst = new THREE.PointLight('#ffb25e', 0, 4, 2);
    this.burst.position.set(0.05, 0.05, -0.75);
    for (const light of [this.key, this.fill, this.burst]) light.layers.enable(CLEAR);
    this.near.add(this.key, this.key.target, this.fill, this.burst, this.dot);
  }

  setMirror() {
    const { world } = this;
    world.shared.mirror.value = this.mirror.target.texture;
    if (this.simple) return;
    for (const mesh of world.grounds) mesh.material.defines.MIRROR = 1;
  }

  useQuickFigures() {
    for (const name of ['gun', 'arms']) {
      const mesh = this.hold.getObjectByName(name);
      mesh.material = figureMaterial(mesh.material, this.handLight);
    }
  }

  /** For slower phones: the same place with cheaper surfaces, one shadow a person and less rain. */
  simplify() {
    if (this.simple) return;
    this.simple = true;
    for (const mesh of this.world.surfaces) {
      const old = mesh.material;
      mesh.material = mesh.userData.quick();
      old.dispose();
    }
    this.useQuickFigures();
    for (const { shadows } of this.people) for (const mesh of shadows[1] ?? []) mesh.visible = false;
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
    this.mirror.resize(size.x, size.y, this.lightest ? 0.2 : this.simple ? 0.3 : 0.42);
    this.world.shared.mirrorSize.value.copy(size);
  }

  async prepare() {
    this.placeCamera(0, false);
    this.movePeople(0);
    const scenes = [[this.scene, this.camera], [this.near, this.nearCamera]];
    for (const [scene, camera] of scenes) {
      const finish = await warmUp(this.renderer, scene, camera);
      finish();
    }
    this.movePeople(0);
    this.draw();
  }

  /**
   * The last step for phones that are still too slow: smaller reflections of
   * the lights and people only, renewed less often, and lighter soldiers.
   */
  lighten() {
    if (this.lightest) return;
    this.lightest = true;
    for (const mesh of this.world.fabric) mesh.layers.set(EYE_ONLY);
    if (this.width) this.resize(this.width, this.height, this.renderer.getPixelRatio());
  }

  measure() {
    return timeFrames(this.renderer, () => this.draw());
  }

  draw() {
    const { renderer } = this;
    const { place, power } = this.world.flash;
    place.value.copy(this.effects.light.position);
    power.value = this.effects.light.intensity * 0.35;
    for (const { lights } of this.people) {
      lights.flashPlace.value.copy(place.value);
      lights.flashPower.value = power.value;
    }
    // On slower phones the reflections are renewed every second or third frame.
    this.turn = (this.turn ?? 0) + 1;
    if (this.turn % (this.lightest ? 3 : this.simple ? 2 : 1) === 0 || this.turn < 3) this.mirror.render(renderer, this.scene, this.camera, [...this.world.grounds, this.world.water, this.rain.group]);
    renderer.clear();
    const gl = renderer.getContext();
    // The rifle comes first, in its own thin slice of depth: what it hides is then never worked out.
    if (!this.screen) {
      gl.depthRange(0, WEAPON_DEPTH);
      this.nearCamera.layers.set(SOLID);
      renderer.render(this.near, this.nearCamera);
    }
    gl.depthRange(WEAPON_DEPTH, 1);
    renderer.render(this.scene, this.camera);
    if (!this.screen) {
      gl.depthRange(0, WEAPON_DEPTH);
      this.nearCamera.layers.set(CLEAR);
      renderer.render(this.near, this.nearCamera);
    }
    gl.depthRange(0, 1);
  }

  frame(seconds, input, performanceNow) {
    this.sounds.resume();
    if (this.screen) return this.showSoldier(seconds);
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
    this.world.live(seconds);
    this.world.dome.position.copy(this.camera.position);
    this.rain.update(this.camera);
    if (this.patrol.update(seconds, player.position)) this.soldier.fallen = 0;
    this.movePeople(seconds);
    this.effects.update(seconds, this.camera);
    this.watchSpeed(performanceNow);
    this.draw();
    return this.hud(hit, performanceNow);
  }

  /** The soldier is solid too. */
  keepApart() {
    const { patrol, player: { position } } = this;
    const dx = position.x - patrol.x;
    const dz = position.z - patrol.z;
    const distance = Math.hypot(dx, dz);
    if (patrol.dead || distance >= 0.85 || distance === 0 || position.y > 1.7) return;
    position.x = patrol.x + (dx / distance) * 0.85;
    position.z = patrol.z + (dz / distance) * 0.85;
  }

  movePeople(seconds) {
    const { patrol, soldier, body, player, camera } = this;
    soldier.root.position.set(patrol.x, 0, patrol.z);
    soldier.root.rotation.y = patrol.turn;
    soldier.showNear(soldier.root.position.distanceTo(camera.position) < (this.lightest ? NEAR / 2 : NEAR));
    soldier.update(seconds, { side: 0, ahead: patrol.speed, low: patrol.low, dead: patrol.dead }, camera.position);
    lightPerson(soldier.lights, soldier.root.position.clone().setY(1.3));
    this.contacts[0].position.set(patrol.x, 0.02, patrol.z);
    this.contacts[0].visible = !patrol.dead;

    const whole = this.settings.bodyView !== 'gun' && !this.screen;
    body.root.visible = whole;
    this.contacts[1].visible = whole && player.onGround;
    if (!whole) return;
    const { x, y, z } = player.position;
    const low = player.stance !== 'stand';
    const back = (player.sliding > 0 ? CHEST_BACK.slide : low ? CHEST_BACK.low : CHEST_BACK.stand) + this.bowed * CHEST_BACK.bowed;
    this.back = (this.back ?? back) + (back - (this.back ?? back)) * ease(9, seconds);
    body.root.position.set(x + Math.sin(player.yaw) * this.back, y, z + Math.cos(player.yaw) * this.back);
    body.root.rotation.y = player.yaw + Math.PI;
    // Only drawn in full while he can see it.
    body.near[0].visible = player.pitch < -0.3;
    body.update(seconds, { ...player.move, low, sliding: player.sliding > 0, air: !player.onGround });
    const floor = groundUnder(x, z, y, BOXES);
    lightPerson(body.lights, new THREE.Vector3(x, y + 1.1, z), floor);
    this.contacts[1].position.set(body.root.position.x, floor + 0.02, body.root.position.z);
  }

  /** Before play: the soldiers to choose from, with Apex standing in the rain. */
  chooseSoldier() {
    this.facing = 0;
    this.screen = new OperatorScreen({
      onTurn: (turn) => { this.facing += turn; },
      onLeave: this.onLeave,
      onPlay: () => {
        this.screen.element.remove();
        this.screen = null;
        this.haptics('tap');
      },
    });
    this.overlay.after(this.screen.element);
  }

  /** Whether the soldiers are on screen and not the game. */
  get choosing() {
    return Boolean(this.screen);
  }

  showSoldier(seconds) {
    const { camera, soldier } = this;
    this.world.live(seconds);
    this.facing *= 1 - ease(0.5, seconds);
    camera.fov = 31;
    camera.position.set(POST.x + 0.5, 1.5, POST.z - 2.75);
    camera.rotation.set(-0.085, Math.PI - 0.39, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.world.dome.position.copy(camera.position);
    this.rain.update(camera);
    this.movePeople(0);
    soldier.root.rotation.y = POST.turn - 0.16 + this.facing;
    soldier.update(seconds, { side: 0, ahead: 0 }, camera.position);
    this.draw();
    return { hit: false, heading: 0, objective: null, pings: [], map: { x: 0, z: 0, heading: 0, walls: [], dots: [] }, health: 100, ammo: this.weapon.ammo, magazine: this.weapon.magazine, reserve: this.weapon.reserve, ammoNote: '', fireMode: '', active: [], aiming: false, viewers: null, signal: '' };
  }

  watchSpeed({ fps, scale, elapsed }) {
    if (this.lightest) return;
    this.slowSeconds = scale <= (this.simple ? LOWEST_SCALE + 0.01 : 0.66) && fps < 46 ? this.slowSeconds + elapsed : 0;
    if (this.slowSeconds < 3) return;
    this.slowSeconds = 0;
    if (this.simple) this.lighten();
    else this.simplify();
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
      for (const [height, kind] of [[0, 'ground'], [SEA, 'sea']]) {
        const distance = (height - ray.origin.y) / ray.direction.y;
        ray.at(distance, point);
        if (distance < best.distance && (point.x < 6.95) === (kind === 'ground')) best = { distance, point: point.clone(), kind };
      }
    }
    const man = this.patrol.dead ? null : this.soldier.hitBy(ray);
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
    this.soldier.struck(ray, found.head);
    this.patrol.hit(found.head);
    this.hitSound.play();
    return true;
  }

  placeCamera(seconds, aiming) {
    const { player, camera } = this;
    this.aim += ((aiming && !player.running && this.weapon.reloading <= 0 ? 1 : 0) - this.aim) * ease(13, seconds);
    this.recoil *= 1 - ease(15, seconds);
    const settle = this.climb * ease(6, seconds);
    this.climb -= settle;
    player.pitch = Math.max(-LOOK_DOWN, player.pitch - settle);
    this.flash -= seconds;
    this.flare.visible = this.flash > 0;
    this.burst.intensity *= Math.exp(-38 * seconds);
    this.bowed = THREE.MathUtils.smoothstep(-player.pitch, 0.7, 1.3);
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
    /** Looking down at his own boots, he takes the rifle out of the way. */
    const aside = this.settings.bodyView === 'gun' ? 0 : this.bowed * (1 - aim);
    this.hands.position.lerpVectors(HIP, AIMED, aim);
    this.hands.position.x += (Math.sin(walk) * 0.010 * pace - this.swing.x * 0.022) * loose - run * 0.03 + aside * 0.07;
    this.hands.position.y += (-Math.abs(Math.cos(walk)) * 0.010 * pace + Math.sin(clock * 1.5) * 0.0016 + this.swing.y * 0.014) * loose - reload * 0.085 - run * 0.05 - this.player.landing * 0.05 - aside * 0.075;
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
    for (const { place, power } of lamps) {
      const way = place.clone().sub(camera.position);
      const strength = power * 30 / (1.5 + way.lengthSq());
      total += strength;
      sum.addScaledVector(way.normalize(), strength);
    }
    sum.normalize().applyQuaternion(camera.quaternion.clone().invert());
    key.position.copy(sum);
    key.intensity = Math.min(1.9, 0.3 + total * 0.85);
    if (!this.simple) return;
    const light = this.handLight;
    light.lampWay.value[0].copy(sum);
    light.lampColor.value[0].copy(key.color).multiplyScalar(key.intensity / Math.PI);
    const turned = camera.quaternion.clone().invert();
    light.upWay.value.set(0, 1, 0).applyQuaternion(turned);
    light.eveningWay.value.copy(this.body.lights.eveningWay.value).applyQuaternion(turned);
    light.flashPlace.value.copy(this.burst.position);
    light.flashPower.value = this.burst.intensity * 0.35;
  }

  /** The slowest of the last ten seconds, so a short stutter does not go unseen. */
  lowest(fps, elapsed) {
    this.second = (this.second ?? 0) + elapsed;
    if (fps && this.second >= 1) {
      this.second = 0;
      this.pace = [...this.pace.slice(-9), fps];
    }
    return this.pace.length ? Math.round(Math.min(...this.pace)) : 0;
  }

  hud(hit, { fps, elapsed }) {
    const { player, weapon, patrol } = this;
    const low = this.lowest(fps, elapsed);
    const heading = (((-player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const near = Math.hypot(patrol.x - player.position.x, patrol.z - player.position.z);
    return {
      hit,
      heading,
      objective: { bearing: (Math.atan2(patrol.x - player.position.x, player.position.z - patrol.z) * 180) / Math.PI, text: patrol.dead ? 'Apex is down' : patrol.returning ? 'Apex is coming back' : `Apex - ${Math.round(near)}m` },
      pings: [],
      map: { x: player.position.x, z: player.position.z, heading, walls: BOXES, dots: patrol.dead ? [] : [{ x: patrol.x, z: patrol.z, color: '#4ade80' }] },
      health: 100,
      ammo: weapon.ammo,
      magazine: weapon.magazine,
      reserve: weapon.reserve,
      ammoNote: weapon.reloading > 0 ? 'Reloading' : weapon.round,
      fireMode: MODE_LABELS[weapon.mode],
      active: [player.stance, ...(this.aim > 0.5 ? ['aim'] : [])],
      aiming: this.aim > 0.5,
      viewers: null,
      signal: fps ? `${Math.round(fps)} FPS, lowest ${low}${this.lightest ? ' · lightest' : this.simple ? ' · light' : ''}` : '',
    };
  }

  pause() {
    this.sounds.pause();
  }

  destroy() {
    this.screen?.element.remove();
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
