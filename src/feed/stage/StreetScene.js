import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { randomFrom } from '../../games/controller-test/textures.js';
import { disposeScene } from './dispose.js';

const ROAD = 7;
const TRACK = [[0, 60], [42, 70], [84, 46], [88, 2], [56, -22], [62, -62], [24, -86], [-22, -70], [-30, -30], [-74, -22], [-84, 24], [-46, 52]];
const NEON = ['#27e5ff', '#0aff7e', '#ff3d8b', '#8b6bff', '#ffb454'];

const canvasTexture = (width, height, paint) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
};

const asphalt = (random) => canvasTexture(256, 256, (c) => {
  c.fillStyle = '#2b323e';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i += 1) {
    c.fillStyle = random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.12)';
    c.fillRect(random() * 256, random() * 256, 1 + random() * 3, 1 + random() * 5);
  }
  c.fillStyle = 'rgba(225,235,240,.75)';
  c.fillRect(126, 0, 4, 120);
  c.fillRect(10, 0, 3, 256);
  c.fillRect(243, 0, 3, 256);
});

const windows = (random) => canvasTexture(256, 512, (c) => {
  c.fillStyle = '#0d1220';
  c.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 32; y += 1) {
    for (let x = 0; x < 12; x += 1) {
      const light = random();
      if (light < 0.58) continue;
      c.fillStyle = light > 0.95 ? '#9fdcf5' : light > 0.8 ? '#e8b878' : '#4a4436';
      c.globalAlpha = 0.35 + random() * 0.65;
      c.fillRect(x * 21 + 6, y * 16 + 4, 11, 8);
    }
  }
});

const glowMap = () => canvasTexture(64, 64, (c) => {
  const light = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, 'rgba(255,255,255,1)');
  light.addColorStop(0.25, 'rgba(255,255,255,.45)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = light;
  c.fillRect(0, 0, 64, 64);
});

/** A neon street circuit at night, driven by a simple computer driver. */
export class StreetScene {
  constructor() {
    this.exposure = 1.6;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1b2450');
    this.scene.fog = new THREE.FogExp2('#1b2450', 0.0125);
    this.camera = new THREE.PerspectiveCamera(66, 0.5, 0.1, 320);
    this.curve = new THREE.CatmullRomCurve3(TRACK.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    this.length = this.curve.getLength();
    this.curve.arcLengthDivisions = 600;
    this.curve.updateArcLengths();
    const random = randomFrom(52);
    this.glow = glowMap();
    this.scene.add(new THREE.HemisphereLight('#a9b8e8', '#2a3350', 2.6));
    const moon = new THREE.DirectionalLight('#cfe0ff', 1.6);
    moon.position.set(-30, 40, 20);
    this.scene.add(moon);
    this.buildRoad(random);
    this.buildCity(random);
    this.buildCar();
    this.place = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.look = new THREE.Vector3();
  }

  /** Centre and sideways direction of the track at a distance along it. */
  at(distance, place, side) {
    const t = (((distance / this.length) % 1) + 1) % 1;
    this.curve.getPointAt(t, place);
    const along = this.curve.getTangentAt(t);
    side.set(-along.z, 0, along.x);
    return Math.atan2(along.x, along.z);
  }

  ribbon(from, to, height, tile, steps = 420) {
    const places = [];
    const uvs = [];
    const order = [];
    const place = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let i = 0; i <= steps; i += 1) {
      const distance = (i / steps) * this.length;
      this.at(distance, place, side);
      for (const [edge, u] of [[from, 0], [to, 1]]) {
        places.push(place.x + side.x * edge, height, place.z + side.z * edge);
        uvs.push(u, distance / tile);
      }
      if (i < steps) order.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(order);
    geometry.computeVertexNormals();
    return geometry;
  }

  buildRoad(random) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#10151f' }));
    ground.position.y = -0.04;
    const road = new THREE.Mesh(this.ribbon(-ROAD, ROAD, 0, 12), new THREE.MeshPhongMaterial({ map: asphalt(random), specular: '#5b76a8', shininess: 38, side: THREE.DoubleSide }));
    const edge = (from, to, color) => new THREE.Mesh(this.ribbon(from, to, 0.02, 1), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false }));
    this.scene.add(ground, road, edge(-ROAD - 0.16, -ROAD, '#1fc4dd'), edge(ROAD, ROAD + 0.16, '#12c96b'));
  }

  buildCity(random) {
    const place = new THREE.Vector3();
    const side = new THREE.Vector3();
    const check = new THREE.Vector3();
    const samples = Array.from({ length: 160 }, (_, i) => this.curve.getPointAt(i / 160));
    const clear = (x, z, gap) => samples.every((point) => Math.hypot(point.x - x, point.z - z) > gap);
    const blocks = [];
    const strips = [];
    const streaks = [];
    for (let distance = 0; distance < this.length; distance += 9) {
      const heading = this.at(distance, place, side);
      for (const way of [-1, 1]) {
        const width = 7 + random() * 6;
        const away = ROAD + 5 + width / 2 + random() * 4;
        check.copy(place).addScaledVector(side, way * away);
        if (!clear(check.x, check.z, ROAD + 2 + width / 2)) continue;
        const tall = 10 + random() ** 2 * 44;
        const block = new THREE.BoxGeometry(width, tall, 8);
        const { uv } = block.attributes;
        const shiftU = Math.floor(random() * 12) / 12;
        const shiftV = Math.floor(random() * 32) / 32;
        for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 0.5 + shiftU, (uv.getY(i) * tall) / 48 + shiftV);
        block.rotateY(heading + Math.PI / 2).translate(check.x, tall / 2, check.z);
        blocks.push(block);
        if (random() < 0.62) {
          // A neon sign on the street side, with its smear on the wet road.
          const color = new THREE.Color(NEON[Math.floor(random() * NEON.length)]);
          const upright = random() < 0.6;
          const size = upright ? [0.35, 3 + random() * 4] : [2.5 + random() * 3, 0.5];
          const near = place.clone().addScaledVector(side, way * (away - width / 2 - 4.300));
          strips.push({ x: near.x, y: 3 + random() * 4 + size[1] / 2, z: near.z, heading, size, color });
          const wet = place.clone().addScaledVector(side, way * (ROAD * 0.55));
          streaks.push({ x: wet.x, z: wet.z, heading, color });
        }
      }
    }
    const towers = new THREE.Mesh(mergeGeometries(blocks), new THREE.MeshBasicMaterial({ map: windows(random) }));
    blocks.forEach((block) => block.dispose());
    this.scene.add(towers);

    const holder = new THREE.Object3D();
    const instanced = (geometry, material, list, setup) => {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((item, index) => {
        holder.rotation.set(0, item.heading, 0);
        setup(item);
        holder.updateMatrix();
        mesh.setMatrixAt(index, holder.matrix);
        mesh.setColorAt(index, item.color);
      });
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    };
    const additive = (opacity) => new THREE.MeshBasicMaterial({ map: this.glow, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true });
    const box = new THREE.BoxGeometry(1, 1, 1);
    instanced(box, new THREE.MeshBasicMaterial({ toneMapped: false }), strips, ({ x, y, z, size }) => {
      holder.position.set(x, y, z);
      holder.scale.set(size[0], size[1], 0.2);
    });
    instanced(new THREE.PlaneGeometry(1, 1), additive(0.5), strips, ({ x, y, z, size }) => {
      holder.position.set(x, y, z);
      holder.scale.set(size[0] + 5, size[1] + 5, 1);
    });
    instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(0.34), streaks, ({ x, z }) => {
      holder.position.set(x, 0.03, z);
      holder.scale.set(7, 1, 11);
    });

    const lamps = [];
    for (let distance = 0; distance < this.length; distance += 24) {
      const heading = this.at(distance, place, side);
      lamps.push({ x: place.x + side.x * (ROAD + 1.2), z: place.z + side.z * (ROAD + 1.2), sx: side.x, sz: side.z, heading, color: new THREE.Color('#cfe4ff') });
    }
    const pole = mergeGeometries([new THREE.CylinderGeometry(0.06, 0.09, 7, 6).translate(0, 3.5, 0), new THREE.BoxGeometry(2.6, 0.08, 0.1).translate(1.2, 7, 0)]);
    instanced(pole, new THREE.MeshLambertMaterial({ color: '#39445a' }), lamps, ({ x, z }) => {
      holder.position.set(x, 0, z);
      holder.scale.set(1, 1, 1);
    });
    instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), additive(0.3), lamps, ({ x, z, sx, sz }) => {
      holder.position.set(x - sx * 2.6, 0.04, z - sz * 2.6);
      holder.scale.set(9, 1, 9);
    });
  }

  buildCar() {
    const paint = new THREE.MeshPhongMaterial({ color: '#c8d3dc', specular: '#9fd8ff', shininess: 90 });
    const dark = new THREE.MeshPhongMaterial({ color: '#131923', specular: '#8fb4d8', shininess: 120 });
    const rubber = new THREE.MeshLambertMaterial({ color: '#0a0b0d' });
    const rim = new THREE.MeshPhongMaterial({ color: '#8b97a5', specular: '#ffffff', shininess: 60 });
    this.paint = paint;
    this.car = new THREE.Group();
    this.body = new THREE.Group();
    const extrude = (points, width, bevel) => {
      const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
      return new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 })
        .translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
    };
    // Side outlines: x is front (+) to back (-), y is up.
    const shell = extrude([[2.15, 0.34], [2.2, 0.55], [1.85, 0.72], [0.85, 0.86], [-1.5, 0.95], [-2.1, 0.92], [-2.18, 0.5], [-2.05, 0.32]], 1.82, 0.07);
    const cabin = extrude([[0.95, 0.84], [0.15, 1.24], [-0.75, 1.27], [-1.75, 0.94]], 1.4, 0.09);
    const roof = extrude([[0.12, 1.25], [0.02, 1.3], [-0.7, 1.32], [-0.85, 1.27]], 1.22, 0.04);
    const mesh = (geometry, material) => this.body.add(new THREE.Mesh(geometry, material));
    mesh(shell, paint);
    mesh(cabin, dark);
    mesh(roof, paint);
    mesh(new RoundedBoxGeometry(1.5, 0.22, 0.08, 2, 0.03).translate(0, 0.45, -2.2), dark);
    mesh(mergeGeometries([
      new THREE.BoxGeometry(1.72, 0.04, 0.36).translate(0, 1.2, -2.02),
      new THREE.BoxGeometry(0.05, 0.26, 0.2).translate(-0.6, 1.07, -1.98),
      new THREE.BoxGeometry(0.05, 0.26, 0.2).translate(0.6, 1.07, -1.98),
    ]), dark);
    mesh(new THREE.BoxGeometry(1.6, 0.055, 0.03).translate(0, 0.76, -2.24), new THREE.MeshBasicMaterial({ color: '#ff2b3f', toneMapped: false }));
    mesh(mergeGeometries([-0.66, 0.66].map((x) => new THREE.BoxGeometry(0.36, 0.05, 0.05).translate(x, 0.62, 2.2))), new THREE.MeshBasicMaterial({ color: '#e8f6ff', toneMapped: false }));
    this.wheels = [[-0.86, 1.32], [0.86, 1.32], [-0.86, -1.34], [0.86, -1.34]].map(([x, z]) => {
      const wheel = new THREE.Group();
      const spokes = [0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(0.245, 0.05, 0.46).rotateX((i / 5) * Math.PI));
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.235, 20).rotateZ(Math.PI / 2), rubber), new THREE.Mesh(mergeGeometries(spokes), rim));
      wheel.position.set(x, 0.34, z);
      this.car.add(wheel);
      return wheel;
    });
    const sprite = (color, size, [x, y, z], opacity) => {
      const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }));
      light.scale.set(...size, 1);
      light.position.set(x, y, z);
      this.body.add(light);
      return light;
    };
    this.brakes = [sprite('#ff2b3f', [1.3, 0.8], [-0.62, 0.76, -2.3], 0.6), sprite('#ff2b3f', [1.3, 0.8], [0.62, 0.76, -2.3], 0.6)];
    const flat = (color, width, depth, z, opacity) => {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glow, color, transparent: true, opacity, depthWrite: false, blending: color === '#000000' ? THREE.NormalBlending : THREE.AdditiveBlending }));
      plane.position.set(0, 0.05, z);
      this.car.add(plane);
      return plane;
    };
    flat('#000000', 3.1, 6, 0, 0.9);
    this.under = flat('#27e5ff', 4.2, 7, 0, 0.55);
    flat('#dfefff', 6, 15, 8.5, 0.42);
    flat('#ff2b3f', 3, 5, -4, 0.35);
    this.car.add(this.body);
    this.scene.add(this.car);
  }

  choose(view) {
    this.view = view;
    this.travelled = view === 1 ? 20 : 300;
    this.speed = 30;
    this.drift = 0;
    this.time = 0;
    this.offset = 0;
    this.paint.color.set(view === 1 ? '#c8d3dc' : '#e8742c');
    this.under.material.color.set(view === 1 ? '#27e5ff' : '#8b6bff');
    this.fresh = true;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(seconds) {
    this.time += seconds;
    const here = this.at(this.travelled, this.place, this.side);
    const soon = this.at(this.travelled + 16, this.look, this.side);
    const bend = Math.atan2(Math.sin(soon - here), Math.cos(soon - here));
    const blend = 1 - Math.exp(-2.6 * seconds);
    this.speed += (36 - Math.min(18, Math.abs(bend) * 24) - this.speed) * blend;
    this.drift += (Math.max(-0.6, Math.min(0.6, bend * 0.85)) - this.drift) * blend;
    this.offset += (Math.max(-3.6, Math.min(3.6, bend * 5)) - this.offset) * blend * 0.7;
    this.travelled = (this.travelled + this.speed * seconds) % this.length;

    const heading = this.at(this.travelled, this.place, this.side);
    // `side` points left of travel turned by 90 degrees; a positive bend leans the same way.
    this.car.position.copy(this.place).addScaledVector(this.side, -this.offset);
    this.car.rotation.y = heading + this.drift;
    this.body.rotation.z = this.drift * 0.1;
    this.body.position.y = Math.sin(this.time * 21) * 0.006;
    for (const wheel of this.wheels) wheel.rotation.x += (this.speed / 0.34) * seconds;
    const braking = Math.abs(bend) > 0.35 ? 1 : 0.5;
    for (const light of this.brakes) light.material.opacity += (braking - light.material.opacity) * blend;

    const behind = this.view === 1 ? 6.4 : 11;
    const height = this.view === 1 ? 2.5 : 9.5;
    const want = this.place.clone().add(new THREE.Vector3(-Math.sin(heading) * behind, height, -Math.cos(heading) * behind)).addScaledVector(this.side, -this.offset * 0.7);
    if (this.fresh) this.camera.position.copy(want);
    else this.camera.position.lerp(want, 1 - Math.exp(-7 * seconds));
    this.fresh = false;
    this.look.copy(this.car.position).add(new THREE.Vector3(Math.sin(heading) * 5, this.view === 1 ? 1.5 : 0, Math.cos(heading) * 5));
    this.camera.lookAt(this.look);
  }

  destroy() {
    disposeScene(this.scene);
  }
}
