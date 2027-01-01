import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOXES, CEILING, HALF, TARGET_SPOTS } from './map.js';
import { concrete, facade, puff, randomFrom } from './textures.js';

const METRES_PER_TILE = 3.2;
const HAZE = '#7d8a93';

/** Lays textures by position in the world, so neighbours line up. */
function worldUv(geometry, tile = METRES_PER_TILE) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const ax = Math.abs(normal.getX(i));
    const ay = Math.abs(normal.getY(i));
    const az = Math.abs(normal.getZ(i));
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (ay >= ax && ay >= az) uv.setXY(i, x / tile, z / tile);
    else if (ax >= az) uv.setXY(i, z / tile, y / tile);
    else uv.setXY(i, x / tile, y / tile);
  }
  return geometry;
}

/** The same bump for the same place, so touching faces never come apart. */
function bumpAt(x, y, z) {
  const wave = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return wave - Math.floor(wave);
}

/** A box with a chewed-off top and rough faces. */
function brokenBox(box) {
  const bottom = box.y ?? 0;
  const tall = box.h - bottom;
  const cut = (length) => Math.max(1, Math.min(40, Math.round(length / 0.34)));
  const geometry = new THREE.BoxGeometry(box.w, tall, box.d, cut(box.w), cut(tall), cut(box.d));
  geometry.translate(box.x, bottom + tall / 2, box.z);
  const { position } = geometry.attributes;
  const hanging = bottom > 0;
  const underCeiling = box.h === CEILING.y && box.z >= CEILING.minZ && box.z <= CEILING.maxZ && Math.abs(box.x) <= CEILING.maxX;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const a = bumpAt(x, y, z) - 0.5;
    const b = bumpAt(z, x, y) - 0.5;
    const c = bumpAt(y, z, x) - 0.5;
    const nearTop = underCeiling ? 0 : Math.max(0, 1 - (box.h - y) / 0.9);
    const nearBottom = hanging ? Math.max(0, 1 - (y - bottom) / 0.5) : 0;
    const bite = box.kind === 'cover' ? 0.2 : 0.75;
    const steps = Math.round(bumpAt(Math.round(x * 0.9), 3, Math.round(z * 0.9)) * 4) / 4;
    position.setXYZ(
      i,
      x + a * 0.07,
      y - nearTop * (steps * bite + Math.abs(b) * 0.16) + nearBottom * Math.abs(b) * 0.45,
      z + c * 0.07,
    );
  }
  // Separate faces keep the broken concrete sharp-edged.
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return worldUv(flat);
}

function slab() {
  const width = CEILING.maxX - CEILING.minX;
  const depth = CEILING.maxZ - CEILING.minZ;
  const geometry = new THREE.BoxGeometry(width, 0.42, depth, 44, 1, 26);
  geometry.translate(0, CEILING.y + 0.21, (CEILING.minZ + CEILING.maxZ) / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const nearEdge = Math.max(0, 1 - (z - CEILING.minZ) / 2.4);
    const ragged = Math.round(bumpAt(Math.round(x * 1.3), 1, 2) * 3) / 3;
    position.setZ(i, z + nearEdge * (ragged * 1.5 - 0.7));
    position.setY(i, position.getY(i) - nearEdge * ragged * 0.3 + (bumpAt(x, 7, z) - 0.5) * 0.07);
  }
  const flat = geometry.toNonIndexed();
  geometry.dispose();
  flat.computeVertexNormals();
  return worldUv(flat);
}

/** Bent steel bars sticking out of broken edges. */
function rebar(random) {
  const parts = [];
  const add = (x, y, z, dx, dy, dz) => {
    const length = 0.35 + random() * 0.75;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(x + dx * length * 0.5, y + dy * length * 0.5, z + dz * length * 0.5),
      new THREE.Vector3(x + dx * length + (random() - 0.5) * 0.3, y + dy * length - 0.1 - random() * 0.2, z + dz * length + (random() - 0.5) * 0.3),
    ]);
    parts.push(new THREE.TubeGeometry(curve, 5, 0.013, 5));
  };
  for (const box of BOXES) {
    const underCeiling = box.h === CEILING.y && Math.abs(box.x) <= CEILING.maxX && box.z >= CEILING.minZ && box.z < CEILING.maxZ;
    if (underCeiling) continue;
    const count = box.kind === 'cover' ? 5 : Math.min(18, Math.round((box.w + box.d) * 0.7));
    for (let i = 0; i < count; i += 1) {
      add(box.x + (random() - 0.5) * box.w * 0.9, box.h - 0.35, box.z + (random() - 0.5) * box.d * 0.6, (random() - 0.5) * 0.9, 1, (random() - 0.5) * 0.9);
    }
  }
  for (let x = CEILING.minX + 0.5; x < CEILING.maxX; x += 0.5 + random() * 0.5) {
    add(x, CEILING.y + 0.15, CEILING.minZ + 0.9, (random() - 0.5) * 0.6, -0.35 * random(), -1.9);
  }
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** A lump of broken concrete. */
function chunk() {
  const geometry = new THREE.DodecahedronGeometry(1, 0);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const size = 0.72 + bumpAt(position.getX(i).toFixed(2) * 1, position.getY(i).toFixed(2) * 1, position.getZ(i).toFixed(2) * 1) * 0.55;
    position.setXYZ(i, position.getX(i) * size, position.getY(i) * size * 0.7, position.getZ(i) * size);
  }
  geometry.computeVertexNormals();
  return worldUv(geometry, 2.5);
}

function rubble(material, random) {
  const spots = [];
  for (const box of BOXES) {
    const around = box.kind === 'cover' ? 16 : Math.min(34, Math.round((box.w + box.d) * 1.6));
    for (let i = 0; i < around; i += 1) {
      const alongX = random() < box.w / (box.w + box.d);
      const side = random() < 0.5 ? -1 : 1;
      const away = 0.1 + random() ** 2 * 1.3;
      spots.push({
        x: box.x + (alongX ? (random() - 0.5) * box.w : side * (box.w / 2 + away)),
        z: box.z + (alongX ? side * (box.d / 2 + away) : (random() - 0.5) * box.d),
        size: 0.04 + random() ** 3 * 0.3,
      });
    }
  }
  for (let i = 0; i < 260; i += 1) spots.push({ x: (random() - 0.5) * HALF * 2, z: (random() - 0.5) * HALF * 2, size: 0.02 + random() ** 4 * 0.14 });
  const mesh = new THREE.InstancedMesh(chunk(), material, spots.length);
  const holder = new THREE.Object3D();
  const color = new THREE.Color();
  spots.forEach((spot, index) => {
    holder.position.set(spot.x, spot.size * 0.25, spot.z);
    holder.rotation.set(random() * 6, random() * 6, random() * 6);
    holder.scale.set(spot.size * (0.7 + random() * 0.8), spot.size, spot.size * (0.7 + random() * 0.8));
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    mesh.setColorAt(index, color.setScalar(0.65 + random() * 0.45));
  });
  return mesh;
}

function skyline(random) {
  const parts = [];
  for (let i = 0; i < 44; i += 1) {
    const angle = (i / 44) * Math.PI * 2 + random() * 0.1;
    const distance = 46 + random() * 46;
    const width = 9 + random() * 10;
    const tall = 9 + random() * 27;
    const geometry = new THREE.BoxGeometry(width, tall, 9 + random() * 9, 6, 1, 6);
    const { position } = geometry.attributes;
    // Shelled roofs: some columns have lost their upper floors.
    for (let p = 0; p < position.count; p += 1) {
      if (position.getY(p) > 0) position.setY(p, position.getY(p) - Math.round(bumpAt(Math.round(position.getX(p) * 0.4), i, 2) * 2) * 0.9);
    }
    geometry.rotateY(Math.round(random() * 3) * 0.15);
    geometry.translate(Math.cos(angle) * distance, tall / 2 - 0.5, Math.sin(angle) * distance);
    parts.push(worldUv(geometry, 26));
  }
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/** Dark soft patches where things meet the ground: cheap and never flickers. */
function contactShade(map) {
  const shapes = BOXES.filter((box) => !box.y);
  const material = new THREE.MeshBasicMaterial({ map, color: '#000000', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, shapes.length);
  const matrix = new THREE.Matrix4();
  shapes.forEach((box, index) => mesh.setMatrixAt(index, matrix.makeScale(box.w + 2.2, 1, box.d + 2.2).setPosition(box.x, 0.012, box.z)));
  return mesh;
}

/** Overcast sky, drawn once and also used for every reflection. */
function buildSky(renderer, scene) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 way;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(way);
        vec2 p = d.xz / max(0.12, d.y + 0.15) * 1.4;
        float cloud = noise(p) * 0.5 + noise(p * 2.3) * 0.3 + noise(p * 5.1) * 0.2;
        vec3 haze = vec3(0.205, 0.255, 0.291);
        vec3 sky = mix(vec3(0.12, 0.155, 0.19), vec3(0.42, 0.48, 0.52), smoothstep(0.25, 0.8, cloud));
        vec3 color = mix(haze, sky, smoothstep(0.02, 0.45, d.y));
        color = mix(vec3(0.035, 0.035, 0.036), color, smoothstep(-0.25, 0.02, d.y));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), material);
  const studio = new THREE.Scene();
  studio.add(dome);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, 0, 1, 400);
  generator.dispose();
  scene.add(dome);
  scene.environment = environment.texture;
  return { dome, environment };
}

/** A steel target in the outline of a person. */
function targetGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.24, 0.75);
  shape.lineTo(-0.27, 1.3);
  shape.quadraticCurveTo(-0.26, 1.44, -0.1, 1.47);
  shape.lineTo(-0.085, 1.53);
  shape.absarc(0, 1.64, 0.125, Math.PI * 1.25, -Math.PI * 0.25, true);
  shape.lineTo(0.1, 1.47);
  shape.quadraticCurveTo(0.26, 1.44, 0.27, 1.3);
  shape.lineTo(0.24, 0.75);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 });
}

/** With `light`, starts in the simpler look that slower phones use. */
export function buildRuin(renderer, scene, { light = false } = {}) {
  const surface = light ? { size: 256, mapOnly: true } : {};
  const random = randomFrom(77);
  scene.fog = new THREE.FogExp2(HAZE, 0.0175);
  const sky = buildSky(renderer, scene);
  scene.environmentIntensity = 1.55;

  const sun = new THREE.DirectionalLight('#e6ecf0', 2.2);
  sun.position.set(-16, 26, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = 5;
  scene.add(sun);
  // Something is burning behind the far ruin.
  const fire = new THREE.PointLight('#ff8a3c', 60, 22, 1.8);
  fire.position.set(15, 1.3, -14);
  scene.add(fire);

  const wallMaterial = new THREE.MeshStandardMaterial({ ...concrete({ ...surface, seed: 3, tint: [150, 145, 136], bump: 1.35 }), roughness: 1, metalness: 0 });
  const floorMaterial = new THREE.MeshStandardMaterial({ ...concrete({ ...surface, size: 512, seed: 12, tint: [128, 121, 112], wet: true, bump: 1.2 }), roughness: 1, metalness: 0 });
  const steel = new THREE.MeshStandardMaterial({ color: '#5a3b2a', roughness: 0.75, metalness: 0.5 });

  const pieces = [...BOXES.map(brokenBox), slab()];
  const walls = new THREE.Mesh(mergeGeometries(pieces), wallMaterial);
  pieces.forEach((piece) => piece.dispose());
  walls.castShadow = true;
  walls.receiveShadow = true;
  const floorGeometry = new THREE.PlaneGeometry(HALF * 2 + 130, HALF * 2 + 130).rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(worldUv(floorGeometry, 7), floorMaterial);
  floor.receiveShadow = true;
  const bars = new THREE.Mesh(rebar(random), steel);
  bars.castShadow = true;
  const stones = rubble(wallMaterial, random);
  stones.receiveShadow = true;
  const soft = puff();
  const city = new THREE.Mesh(skyline(random), new THREE.MeshStandardMaterial({ map: facade(), roughness: 0.9 }));
  scene.add(walls, floor, bars, stones, city, contactShade(soft));

  const plate = targetGeometry();
  const plateMaterial = new THREE.MeshStandardMaterial({ color: '#b8b2a4', map: wallMaterial.map, normalMap: wallMaterial.normalMap, roughness: 0.5, metalness: 0.35 });
  const mark = new THREE.RingGeometry(0.055, 0.095, 24);
  const markMaterial = new THREE.MeshStandardMaterial({ color: '#c32a1e', roughness: 0.6 });
  const stand = mergeGeometries([
    new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6).translate(-0.15, 0.4, 0.01),
    new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6).translate(0.15, 0.4, 0.01),
    new THREE.BoxGeometry(0.6, 0.03, 0.4).translate(0, 0.015, 0),
  ]);
  const targets = TARGET_SPOTS.map(({ x, z }) => {
    const hinge = new THREE.Group();
    hinge.position.set(x, 0, z);
    hinge.rotation.order = 'YXZ';
    const disc = new THREE.Mesh(plate, plateMaterial);
    const ring = new THREE.Mesh(mark, markMaterial);
    ring.position.set(0, 1.18, 0.042);
    hinge.add(disc, ring, new THREE.Mesh(stand, steel));
    scene.add(hinge);
    return { hinge, disc, x, z, down: 0, fall: 0 };
  });

  // Bullets are tested against plain boxes: far quicker than the broken shapes.
  const solid = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), BOXES.length + 1);
  const matrix = new THREE.Matrix4();
  BOXES.forEach((box, index) => {
    const bottom = box.y ?? 0;
    solid.setMatrixAt(index, matrix.makeScale(box.w, box.h - bottom, box.d).setPosition(box.x, (box.h + bottom) / 2, box.z));
  });
  solid.setMatrixAt(BOXES.length, matrix.makeScale(CEILING.maxX - CEILING.minX, 0.42, CEILING.maxZ - CEILING.minZ).setPosition(0, CEILING.y + 0.21, (CEILING.minZ + CEILING.maxZ) / 2));
  solid.visible = false;
  scene.add(solid);

  /** For slower phones: simpler surfaces and no extra light. */
  const simplify = () => {
    for (const mesh of [walls, floor, stones, city]) {
      const { material } = mesh;
      if (material.isMeshLambertMaterial) continue;
      mesh.material = new THREE.MeshLambertMaterial({ map: material.map });
      // Without reflections the wet floor would look black, so lift it.
      if (mesh === floor) mesh.material.color.setRGB(1.35, 1.45, 1.55);
      material.normalMap?.dispose();
      material.roughnessMap?.dispose();
      material.dispose();
    }
    plateMaterial.normalMap = null;
    plateMaterial.needsUpdate = true;
    fire.visible = false;
    scene.add(new THREE.HemisphereLight('#aebdc7', '#4a4742', 1.1));
  };
  if (light) simplify();
  return { sky, fire, floor, solid, targets, soft, simplify };
}
