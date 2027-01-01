import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { camouflage } from './textures.js';

/** Collects shapes by material and joins each set into one draw call. */
class Kit {
  constructor() {
    this.sets = new Map();
  }

  add(material, geometry, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
    const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    shape.applyMatrix4(place);
    if (!this.sets.has(material)) this.sets.set(material, []);
    this.sets.get(material).push(shape);
    return this;
  }

  box(material, size, place, turn, round = 0.004) {
    return this.add(material, new RoundedBoxGeometry(...size, 2, Math.min(round, Math.min(...size) * 0.45)), place, turn);
  }

  /** A tube along z unless turned. */
  tube(material, radius, length, place, turn = [0, 0, 0], sides = 16, end = radius) {
    return this.add(material, new THREE.CylinderGeometry(end, radius, length, sides).rotateX(-Math.PI / 2), place, turn);
  }

  limb(material, from, to, radius, end = radius) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const length = a.distanceTo(b);
    const geometry = new THREE.CylinderGeometry(end, radius, length, 12, 1).translate(0, length / 2, 0);
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    this.add(material, geometry, from, [turn.x, turn.y, turn.z]);
    this.add(material, new THREE.SphereGeometry(radius, 12, 8), from);
    return this.add(material, new THREE.SphereGeometry(end, 12, 8), to);
  }

  build() {
    const group = new THREE.Group();
    for (const [material, shapes] of this.sets) group.add(new THREE.Mesh(mergeGeometries(shapes), material));
    return group;
  }
}

/** A gloved fist closed around a grip at the origin; side is -1 left, 1 right. */
function fist(kit, glove, pad, [x, y, z], side, underhand) {
  const at = (a, b, c) => [x + a * side, y + b, z + c];
  if (underhand) {
    kit.box(glove, [0.07, 0.03, 0.085], at(0.004, -0.034, 0), [0, 0, 0.08 * side], 0.013);
    for (let i = 0; i < 4; i += 1) {
      const c = -0.032 + i * 0.0215;
      kit.limb(glove, at(-0.03, -0.03, c), at(-0.041, 0.002, c - 0.002), 0.0105, 0.0095);
      kit.limb(glove, at(-0.041, 0.002, c - 0.002), at(-0.03, 0.023, c - 0.003), 0.0095, 0.0085);
    }
    kit.limb(glove, at(0.034, -0.024, 0.014), at(0.04, 0.014, -0.016), 0.012, 0.0095);
    return;
  }
  kit.box(glove, [0.036, 0.075, 0.07], at(0.022, -0.004, 0.018), [-0.3, 0, 0], 0.014);
  for (let i = 0; i < 3; i += 1) {
    const b = 0.008 - i * 0.0215;
    kit.limb(glove, at(0.03, b, -0.012), at(0.012, b - 0.002, -0.037), 0.0108, 0.0098);
    kit.limb(glove, at(0.012, b - 0.002, -0.037), at(-0.02, b - 0.004, -0.026), 0.0098, 0.0088);
    kit.box(pad, [0.012, 0.014, 0.017], at(0.038, b, -0.014), [0, 0, 0], 0.004);
  }
  kit.limb(glove, at(0.028, 0.033, -0.006), at(0.018, 0.036, -0.055), 0.0102, 0.0085);
  kit.limb(glove, at(0.012, 0.03, 0.035), at(-0.024, 0.024, 0.008), 0.0122, 0.0098);
}

function flashSprite(map) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  sprite.visible = false;
  return sprite;
}

/** The carbine and pistol in first person, with gloved hands and sleeves. */
export function buildWeapons(flareMap) {
  const metal = new THREE.MeshStandardMaterial({ color: '#26282a', roughness: 0.42, metalness: 0.75 });
  const polymer = new THREE.MeshStandardMaterial({ color: '#33342f', roughness: 0.72, metalness: 0.05 });
  const tan = new THREE.MeshStandardMaterial({ color: '#6b6250', roughness: 0.7, metalness: 0.05 });
  const worn = new THREE.MeshStandardMaterial({ color: '#77797a', roughness: 0.32, metalness: 0.9 });
  const glove = new THREE.MeshStandardMaterial({ color: '#4b463b', roughness: 0.88 });
  const pad = new THREE.MeshStandardMaterial({ color: '#24231f', roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ map: camouflage(), roughness: 0.95 });
  const glass = new THREE.MeshStandardMaterial({ color: '#7fa0a8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.1, depthWrite: false });
  const dot = new THREE.MeshBasicMaterial({ color: '#ff3a2a', toneMapped: false, transparent: true, depthWrite: false });

  const carbine = new Kit();
  // Receiver, rails and stock.
  carbine.box(metal, [0.036, 0.044, 0.2], [0, 0.004, 0.02]);
  carbine.box(metal, [0.031, 0.036, 0.13], [0, -0.03, 0.03]);
  carbine.box(worn, [0.0015, 0.016, 0.055], [0.0185, 0.008, 0.01], [0, 0, 0], 0.0005);
  carbine.box(metal, [0.012, 0.01, 0.02], [0.022, 0.006, 0.062]);
  carbine.box(metal, [0.05, 0.007, 0.018], [0, 0.021, 0.118]);
  carbine.tube(metal, 0.0155, 0.17, [0, 0, 0.19]);
  carbine.box(polymer, [0.038, 0.062, 0.13], [0, -0.012, 0.255], [0.06, 0, 0], 0.01);
  carbine.box(pad, [0.036, 0.118, 0.022], [0, -0.032, 0.325], [0, 0, 0], 0.008);
  // Handguard with ridges, barrel and flash hider.
  carbine.box(tan, [0.046, 0.05, 0.27], [0, 0.004, -0.215], [0, 0, 0], 0.01);
  for (let i = 0; i < 12; i += 1) {
    const z = -0.095 - i * 0.021;
    carbine.box(polymer, [0.022, 0.006, 0.011], [0, 0.0315, z], [0, 0, 0], 0.001);
    carbine.box(polymer, [0.006, 0.02, 0.011], [-0.0255, 0.004, z], [0, 0, 0], 0.001);
    carbine.box(polymer, [0.006, 0.02, 0.011], [0.0255, 0.004, z], [0, 0, 0], 0.001);
  }
  for (let i = 0; i < 9; i += 1) carbine.box(metal, [0.021, 0.006, 0.011], [0, 0.0285, 0.1 - i * 0.021], [0, 0, 0], 0.001);
  carbine.tube(metal, 0.0085, 0.19, [0, 0.004, -0.435]);
  carbine.tube(metal, 0.0125, 0.055, [0, 0.004, -0.545]);
  carbine.box(metal, [0.013, 0.036, 0.016], [0, 0.021, -0.375]);
  // Folded front sight, torch on the side.
  carbine.box(metal, [0.02, 0.01, 0.03], [0, 0.038, -0.325]);
  carbine.tube(metal, 0.0125, 0.085, [0.037, 0.006, -0.3]);
  carbine.tube(worn, 0.0142, 0.014, [0.037, 0.006, -0.346]);
  // Magazine, curved by stacking, then the grip and trigger guard.
  for (let i = 0; i < 6; i += 1) carbine.box(polymer, [0.0235, 0.033, 0.06 - i * 0.0006], [0, -0.06 - i * 0.0265, -0.018 - i * i * 0.0011], [0.06 + i * 0.045, 0, 0], 0.004);
  carbine.box(polymer, [0.028, 0.095, 0.042], [0, -0.088, 0.1], [-0.36, 0, 0], 0.01);
  carbine.box(metal, [0.01, 0.005, 0.06], [0, -0.069, 0.05], [0, 0, 0], 0.002);
  // Holographic sight: an open frame the player can look through.
  carbine.box(metal, [0.036, 0.016, 0.085], [0, 0.04, 0.03]);
  carbine.box(metal, [0.0045, 0.041, 0.05], [-0.0195, 0.066, 0.02], [0, 0, 0], 0.0018);
  carbine.box(metal, [0.0045, 0.041, 0.05], [0.0195, 0.066, 0.02], [0, 0, 0], 0.0018);
  carbine.box(metal, [0.0435, 0.005, 0.05], [0, 0.087, 0.02], [0, 0, 0], 0.0018);
  carbine.box(glass, [0.035, 0.036, 0.001], [0, 0.067, 0.008], [0, 0, 0], 0.0004);
  fist(carbine, glove, pad, [0, -0.085, 0.102], 1, false);
  fist(carbine, glove, pad, [0, -0.012, -0.235], -1, true);
  carbine.limb(cloth, [0.045, -0.115, 0.165], [0.13, -0.25, 0.42], 0.036, 0.056);
  carbine.limb(pad, [0.036, -0.098, 0.137], [0.05, -0.12, 0.175], 0.031, 0.034);
  carbine.limb(cloth, [-0.045, -0.085, -0.175], [-0.2, -0.27, 0.16], 0.036, 0.058);
  carbine.limb(pad, [-0.018, -0.056, -0.222], [-0.05, -0.09, -0.165], 0.031, 0.035);
  const rifle = carbine.build();
  const reticle = new THREE.Group();
  reticle.add(new THREE.Mesh(new THREE.CircleGeometry(0.00055, 12), dot), new THREE.Mesh(new THREE.RingGeometry(0.0062, 0.0069, 40), dot));
  reticle.position.set(0, 0.067, 0.0095);
  rifle.add(reticle);
  const rifleFlash = flashSprite(flareMap);
  rifleFlash.position.set(0, 0.004, -0.62);
  rifle.add(rifleFlash);

  const sidearm = new Kit();
  sidearm.box(metal, [0.027, 0.031, 0.185], [0, 0.02, -0.055], [0, 0, 0], 0.005);
  sidearm.box(polymer, [0.025, 0.019, 0.155], [0, -0.004, -0.045], [0, 0, 0], 0.004);
  for (let i = 0; i < 6; i += 1) sidearm.box(worn, [0.0278, 0.021, 0.0016], [0, 0.021, 0.004 + i * 0.0055], [0, 0, 0], 0.0004);
  sidearm.box(worn, [0.0278, 0.012, 0.03], [0, 0.028, -0.048], [0, 0, 0], 0.002);
  sidearm.tube(worn, 0.0068, 0.012, [0, 0.02, -0.15]);
  sidearm.box(polymer, [0.027, 0.1, 0.046], [0, -0.058, 0.02], [-0.28, 0, 0], 0.009);
  sidearm.box(polymer, [0.009, 0.004, 0.05], [0, -0.04, -0.035], [0, 0, 0], 0.0015);
  sidearm.box(polymer, [0.009, 0.03, 0.004], [0, -0.026, -0.06], [0, 0, 0], 0.0015);
  sidearm.box(metal, [0.004, 0.006, 0.006], [0, 0.0385, -0.138], [0, 0, 0], 0.0008);
  sidearm.box(metal, [0.006, 0.007, 0.007], [-0.0075, 0.039, 0.028], [0, 0, 0], 0.0008);
  sidearm.box(metal, [0.006, 0.007, 0.007], [0.0075, 0.039, 0.028], [0, 0, 0], 0.0008);
  fist(sidearm, glove, pad, [0, -0.05, 0.02], 1, false);
  sidearm.limb(pad, [0.034, -0.062, 0.055], [0.048, -0.082, 0.095], 0.031, 0.034);
  sidearm.limb(cloth, [0.045, -0.078, 0.088], [0.13, -0.19, 0.36], 0.036, 0.056);
  const pistol = sidearm.build();
  const pistolFlash = flashSprite(flareMap);
  pistolFlash.position.set(0, 0.02, -0.19);
  pistol.add(pistolFlash);

  return [
    { group: rifle, flash: rifleFlash, sight: 0.067, aimBack: -0.235, eject: new THREE.Vector3(0.03, 0.01, 0.01) },
    { group: pistol, flash: pistolFlash, sight: 0.0425, aimBack: -0.4, eject: new THREE.Vector3(0.02, 0.03, -0.04) },
  ];
}
