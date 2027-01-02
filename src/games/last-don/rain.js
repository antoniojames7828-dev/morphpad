import * as THREE from 'three';
import { nearLamps } from './harbour.js';

const BOX = new THREE.Vector3(22, 11, 22);

/** Falling rain that catches the light of the lamps, and the splashes it makes. All on the GPU. */
export class Rain {
  constructor(scene, shared, simple) {
    this.shared = shared;
    this.uniforms = {
      time: shared.time,
      centre: { value: new THREE.Vector3() },
      box: { value: BOX },
      lamps: { value: nearLamps.map(({ place }) => place) },
      power: { value: nearLamps.map(({ power }) => power) },
      tall: { value: 1 },
    };
    this.group = new THREE.Group();
    this.group.add(this.streaks(simple ? 1400 : 2200), this.splashes(simple ? 160 : 420));
    scene.add(this.group);
  }

  quads(count, attributes) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(count * attributes);
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = Math.random();
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, attributes));
    geometry.instanceCount = count;
    return geometry;
  }

  mesh(geometry, vertexShader, fragmentShader) {
    const material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  streaks(count) {
    // The drops live in a box that wraps around the camera.
    return this.mesh(this.quads(count, 4), `attribute vec4 seed; uniform float time; uniform vec3 centre; uniform vec3 box; uniform vec3 lamps[4]; uniform float power[4]; varying vec4 shade; varying vec2 at;
      void main() {
        float speed = 9.5 + seed.w * 3.0; vec3 fall = vec3(0.9, -speed, 0.35);
        vec3 p = mod(seed.xyz * box + fall * time - centre, box) + centre - box * 0.5;
        float far = distance(p, centre); float length_ = 0.30 + seed.w * 0.22;
        vec3 along = -normalize(fall); vec3 side = normalize(cross(along, p - cameraPosition));
        vec3 light = vec3(0.055, 0.075, 0.095);
        for (int i = 0; i < 4; i++) { vec3 l = lamps[i] - p; float d = dot(l, l); light += vec3(1.0, 0.58, 0.28) * power[i] * 1.5 / (1.2 + d) * smoothstep(-0.6, 0.5, l.y); }
        // Under the eaves and behind walls it stays dry.
        float dry = step(-6.5, p.x) * step(-6.9, p.z) * step(p.x > 6.9 ? -0.85 : -0.02, p.y);
        shade = vec4(light, smoothstep(0.7, 2.2, far) * (1.0 - smoothstep(8.0, 11.0, far)) * dry * 0.85); at = position.xy;
        vec3 world = p + along * position.y * length_ + side * position.x * (0.0042 + far * 0.0013);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`, `varying vec4 shade; varying vec2 at;
      void main() { float a = shade.a * (1.0 - abs(at.x) * 2.0) * smoothstep(0.0, 0.35, at.y) * (1.0 - at.y * 0.75); if (a < 0.004) discard; gl_FragColor = vec4(shade.rgb * 2.6, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`);
  }

  splashes(count) {
    return this.mesh(this.quads(count, 4), `attribute vec4 seed; uniform float time; uniform vec3 centre; uniform vec3 lamps[4]; uniform float power[4]; varying vec4 shade; varying vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      void main() {
        float t = time * (2.3 + seed.z) + seed.w * 9.0; float age = fract(t); float turn = floor(t);
        vec2 jump = vec2(hash(seed.xy + turn), hash(seed.yx + turn * 1.7)); vec2 span = vec2(15.0);
        vec2 p = mod(jump * span - centre.xz, span) + centre.xz - span * 0.5; float size = 0.022 + 0.026 * seed.z;
        vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        vec3 light = vec3(0.07, 0.09, 0.11); vec3 w = vec3(p.x, 0.02, p.y);
        for (int i = 0; i < 4; i++) { vec3 l = lamps[i] - w; light += vec3(1.0, 0.58, 0.28) * power[i] * 2.2 / (1.5 + dot(l, l)); }
        float inside = step(-6.9, p.x) * step(p.x, 6.9) * step(-6.8, p.y);
        shade = vec4(light, (1.0 - age) * inside); at = vec2(position.x * 2.0, position.y);
        vec3 world = w + side * position.x * size * (0.6 + age * 1.5) + vec3(0.0, position.y * size * (0.5 + 1.2 * age * (1.0 - age) * 2.0), 0.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`, `varying vec4 shade; varying vec2 at;
      void main() { float crown = smoothstep(0.34, 0.0, abs(at.y - 0.15 - at.x * at.x * 0.75)); float a = shade.a * crown * 0.38; if (a < 0.01) discard; gl_FragColor = vec4(shade.rgb * 2.2, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`);
  }

  update(camera) {
    this.uniforms.centre.value.copy(camera.position);
  }
}
