import * as THREE from 'three';
import { flare } from './textures.js';
import { CEILING } from './map.js';

const SPARKS = 160;
const PUFFS = 22;
const SHELLS = 14;
const TRACERS = 16;
const DROPS = 700;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Sparks, smoke, shells, tracers, flashes and rain. Made once, then reused. */
export class Effects {
  /** @param {{rain?:boolean}} options `rain: false` for a place that brings its own */
  constructor(scene, soft, { rain = true } = {}) {
    this.scene = scene;
    this.holder = new THREE.Object3D();
    this.buildSparks();
    this.buildPuffs(soft);
    this.buildShells();
    this.buildTracers();
    if (rain) this.buildRain();
    this.light = new THREE.PointLight('#ffb25e', 0, 16, 1.9);
    this.lightFade = 20;
    scene.add(this.light);
    this.flareMap = flare();
    this.smokeClock = 0;
  }

  buildSparks() {
    this.sparkPlaces = new Float32Array(SPARKS * 6);
    this.sparks = Array.from({ length: SPARKS }, () => ({ life: 0, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0 }));
    this.nextSpark = 0;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.sparkPlaces, 3).setUsage(THREE.DynamicDrawUsage));
    const colors = new Float32Array(SPARKS * 6);
    for (let i = 0; i < SPARKS; i += 1) colors.set([1, 0.82, 0.5, 1, 0.35, 0.05], i * 6);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.sparkLines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.sparkLines.frustumCulled = false;
    this.scene.add(this.sparkLines);
  }

  buildPuffs(map) {
    this.puffs = Array.from({ length: PUFFS }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
      sprite.visible = false;
      this.scene.add(sprite);
      return { sprite, life: 0, span: 1, from: 0.2, to: 1, strength: 0.4, rise: 0.3 };
    });
    this.nextPuff = 0;
  }

  buildShells() {
    const brass = new THREE.MeshStandardMaterial({ color: '#d8a24a', roughness: 0.28, metalness: 1 });
    this.shellMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.045, 7), brass, SHELLS);
    this.shellMesh.frustumCulled = false;
    this.shells = Array.from({ length: SHELLS }, () => ({ life: 0, place: new THREE.Vector3(), speed: new THREE.Vector3(), turn: 0 }));
    for (let i = 0; i < SHELLS; i += 1) this.shellMesh.setMatrixAt(i, HIDDEN);
    this.nextShell = 0;
    this.scene.add(this.shellMesh);
  }

  buildTracers() {
    const line = new THREE.CylinderGeometry(0.008, 0.008, 1, 5).rotateX(Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.tracers = Array.from({ length: TRACERS }, () => {
      const mesh = new THREE.Mesh(line, material);
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, life: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), travelled: 0, distance: 0 };
    });
    this.nextTracer = 0;
  }

  buildRain() {
    const places = new Float32Array(DROPS * 6);
    const ends = new Float32Array(DROPS * 2);
    for (let i = 0; i < DROPS; i += 1) {
      const drop = [Math.random() * 24, Math.random() * 11, Math.random() * 24];
      places.set([...drop, ...drop], i * 6);
      ends.set([0, 1], i * 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
    geometry.setAttribute('end', new THREE.BufferAttribute(ends, 1));
    this.rainMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        centre: { value: new THREE.Vector3() },
        dry: { value: new THREE.Vector4(CEILING.minX, CEILING.minZ + 0.4, CEILING.maxX, CEILING.maxZ) },
      },
      // The drops live in a box that wraps around the camera, moved on the GPU.
      vertexShader: `attribute float end; uniform float time; uniform vec3 centre; uniform vec4 dry; varying float seen;
        void main() {
          vec3 p = position;
          p.y -= time * 10.5;
          p.xz += time * vec2(0.9, 0.4);
          p = mod(p - centre + vec3(12.0, 5.5, 12.0), vec3(24.0, 11.0, 24.0)) + centre - vec3(12.0, 5.5, 12.0);
          bool under = p.x > dry.x && p.x < dry.z && p.z > dry.y && p.z < dry.w;
          seen = (under || p.y < 0.0) ? 0.0 : (0.22 * smoothstep(0.6, 2.5, distance(p, centre)) * (1.0 - end * 0.7));
          p += end * vec3(0.03, 0.34, 0.013) * -1.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float seen; void main() { if (seen < 0.01) discard; gl_FragColor = vec4(0.78, 0.85, 0.9, seen); }',
    });
    const rain = new THREE.LineSegments(geometry, this.rainMaterial);
    rain.frustumCulled = false;
    rain.renderOrder = 2;
    this.scene.add(rain);
  }

  /** A short-lived burst of light from gunfire or a blast. */
  glow(place, strength, fade) {
    this.light.position.copy(place);
    this.light.intensity = strength;
    this.lightFade = fade;
  }

  spray(place, away, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const spark = this.sparks[this.nextSpark];
      this.nextSpark = (this.nextSpark + 1) % SPARKS;
      const force = speed * (0.3 + Math.random());
      spark.x = place.x;
      spark.y = place.y;
      spark.z = place.z;
      spark.vx = (away.x + (Math.random() - 0.5) * 1.6) * force;
      spark.vy = (away.y + (Math.random() - 0.3) * 1.5) * force;
      spark.vz = (away.z + (Math.random() - 0.5) * 1.6) * force;
      spark.life = 0.16 + Math.random() * 0.4;
    }
  }

  smoke(place, { from = 0.15, to = 0.9, span = 0.8, strength = 0.35, rise = 0.5, color = '#a7a49c' } = {}) {
    const puff = this.puffs[this.nextPuff];
    this.nextPuff = (this.nextPuff + 1) % PUFFS;
    puff.sprite.position.copy(place);
    puff.sprite.material.color.set(color);
    puff.sprite.material.rotation = Math.random() * 6;
    puff.sprite.visible = true;
    Object.assign(puff, { life: span, span, from, to, strength, rise });
  }

  shell(place, speed) {
    const shell = this.shells[this.nextShell];
    this.nextShell = (this.nextShell + 1) % SHELLS;
    shell.place.copy(place);
    shell.speed.copy(speed);
    shell.life = 1.6;
  }

  tracer(from, to) {
    const tracer = this.tracers[this.nextTracer];
    this.nextTracer = (this.nextTracer + 1) % TRACERS;
    tracer.from.copy(from);
    tracer.to.copy(to);
    tracer.distance = from.distanceTo(to);
    tracer.travelled = 0;
    tracer.life = 1;
    tracer.mesh.lookAt(to);
  }

  /** A fire's flicker and smoke. */
  burn(seconds, fire) {
    const time = performance.now() / 1000;
    fire.intensity = 55 + Math.sin(time * 9) * 9 + Math.sin(time * 23) * 7;
    this.smokeClock -= seconds;
    if (this.smokeClock <= 0) {
      this.smokeClock = 0.75;
      this.smoke(fire.position, { from: 1, to: 4.5, span: 5, strength: 0.34, rise: 1, color: '#4d4a47' });
    }
  }

  update(seconds, camera, fire = null) {
    this.light.intensity *= Math.exp(-this.lightFade * seconds);
    if (this.rainMaterial) {
      this.rainMaterial.uniforms.time.value = (this.rainMaterial.uniforms.time.value + seconds) % 264;
      this.rainMaterial.uniforms.centre.value.copy(camera.position);
    }
    if (fire) this.burn(seconds, fire);

    this.sparks.forEach((spark, index) => {
      if (spark.life > 0) {
        spark.life -= seconds;
        spark.vy -= 12 * seconds;
        spark.x += spark.vx * seconds;
        spark.y += spark.vy * seconds;
        spark.z += spark.vz * seconds;
        if (spark.y < 0.02) {
          spark.y = 0.02;
          spark.vy *= -0.4;
        }
        if (spark.life <= 0) spark.y = -9;
      }
      const tail = spark.life > 0 ? 0.022 : 0;
      this.sparkPlaces.set([spark.x, spark.y, spark.z, spark.x - spark.vx * tail, spark.y - spark.vy * tail, spark.z - spark.vz * tail], index * 6);
    });
    this.sparkLines.geometry.attributes.position.needsUpdate = true;

    for (const puff of this.puffs) {
      if (puff.life <= 0) continue;
      puff.life -= seconds;
      const age = 1 - Math.max(0, puff.life) / puff.span;
      puff.sprite.scale.setScalar(puff.from + (puff.to - puff.from) * Math.sqrt(age));
      puff.sprite.position.y += puff.rise * seconds;
      puff.sprite.material.opacity = puff.strength * Math.min(1, age * 8) * (1 - age);
      puff.sprite.visible = puff.life > 0;
    }

    this.shells.forEach((shell, index) => {
      if (shell.life <= 0) return;
      shell.life -= seconds;
      shell.speed.y -= 11 * seconds;
      shell.place.addScaledVector(shell.speed, seconds);
      shell.turn += seconds * 22;
      if (shell.place.y < 0.01) {
        shell.place.y = 0.01;
        shell.speed.set(shell.speed.x * 0.4, Math.abs(shell.speed.y) * 0.3, shell.speed.z * 0.4);
      }
      this.holder.position.copy(shell.place);
      this.holder.rotation.set(shell.turn, shell.turn * 0.6, 0.6);
      this.holder.updateMatrix();
      this.shellMesh.setMatrixAt(index, shell.life > 0 ? this.holder.matrix : HIDDEN);
      this.shellMesh.instanceMatrix.needsUpdate = true;
    });

    for (const tracer of this.tracers) {
      if (tracer.life <= 0) continue;
      tracer.travelled += seconds * 190;
      const length = Math.min(3.5, tracer.distance);
      if (tracer.travelled >= tracer.distance) tracer.life = 0;
      tracer.mesh.visible = tracer.life > 0;
      tracer.mesh.scale.z = length;
      tracer.mesh.position.lerpVectors(tracer.from, tracer.to, Math.min(1, Math.max(0, tracer.travelled - length / 2) / tracer.distance));
      tracer.mesh.lookAt(tracer.to);
    }
  }
}
