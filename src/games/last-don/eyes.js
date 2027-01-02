import * as THREE from 'three';

/** Where the eyeballs sit in a soldier at rest, which way he looks, and how big they are. */
const PLACES = [[0.0351, 1.6657, 0.2067], [-0.0241, 1.668, 0.2194]];
const AHEAD = new THREE.Vector3(0.21, -0.27, 0.94).normalize();
const SIZE = 0.01752;
const FURTHEST = 0.26;
const FORWARD = new THREE.Vector3(0, 0, 1);

/** Two wet eyes that look at whoever stands in front of them, wander a little, and blink. */
export class Eyes {
  constructor(root, head, lights, layer) {
    const shared = { blink: { value: 0 }, ...lights };
    const ball = new THREE.SphereGeometry(SIZE, 20, 14);
    root.updateMatrixWorld(true);
    this.balls = PLACES.map((at) => {
      const eye = new THREE.Mesh(ball, new THREE.ShaderMaterial({
        uniforms: shared,
        vertexShader: 'varying vec3 at; varying vec3 vN; varying vec3 vPlace; void main() { at = normalize(position); vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * world; }',
        fragmentShader: `varying vec3 at; varying vec3 vN; varying vec3 vPlace; uniform float blink;
          uniform vec3 lampWay[2]; uniform vec3 lampColor[2]; uniform vec3 eveningWay; uniform vec3 eveningColor; uniform vec3 skyColor; uniform vec3 faceColor;
          void main() {
            vec3 n = normalize(vN); vec3 eye = normalize(cameraPosition - vPlace); float r = acos(clamp(at.z, -1.0, 1.0)); float turn = atan(at.y, at.x);
            vec3 white = vec3(0.135, 0.115, 0.105) - vec3(0.005, 0.03, 0.03) * smoothstep(0.5, 1.1, r);
            float rays = 0.72 + 0.28 * sin(turn * 23.0 + sin(turn * 9.0) * 2.0); vec3 iris = mix(vec3(0.15, 0.085, 0.035), vec3(0.055, 0.095, 0.11), smoothstep(0.16, 0.27, r)) * rays;
            iris *= 1.0 - 0.85 * smoothstep(0.29, 0.37, r); vec3 paint = mix(iris, white, smoothstep(0.345, 0.385, r)); paint *= smoothstep(0.15, 0.18, r) * 0.97 + 0.03;
            // The upper lid shades the eye.
            paint *= mix(0.32, 1.0, smoothstep(0.42, 0.05, at.y)); float lid = step(0.55 - blink * 1.3, at.y); paint = mix(paint, vec3(0.30, 0.165, 0.115), lid * step(0.01, blink));
            vec3 sum = paint * (skyColor * 1.3 + faceColor * 1.6 + eveningColor * max(dot(n, eveningWay), 0.0));
            for (int i = 0; i < 2; i++) { sum += lampColor[i] * (paint * max(dot(n, lampWay[i]) * 0.7 + 0.3, 0.0) + (1.0 - lid) * pow(max(dot(n, normalize(lampWay[i] + eye)), 0.0), 420.0) * 1.6); }
            sum += (1.0 - lid) * skyColor * 0.5 * pow(1.0 - max(dot(n, eye), 0.0), 3.0);
            gl_FragColor = vec4(sum, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }));
      eye.position.set(...at);
      eye.layers.set(layer);
      root.add(eye);
      head.attach(eye);
      return eye;
    });
    this.blink = shared.blink;
    /** The way straight ahead, as the head bone sees it. */
    this.ahead = AHEAD.clone().transformDirection(head.matrixWorld.clone().invert());
    this.head = head;
    this.time = Math.random() * 5;
    this.way = this.ahead.clone();
  }

  /** @param {THREE.Vector3|null} target what he looks at */
  update(seconds, target) {
    this.time += seconds;
    const { ahead, head, time } = this;
    const wanted = new THREE.Vector3();
    if (target) wanted.copy(target).applyMatrix4(head.matrixWorld.clone().invert()).sub(this.balls[0].position).normalize();
    if (!target || wanted.angleTo(ahead) > 1.1) wanted.copy(ahead);
    // Eyes never rest quite still.
    const jump = Math.floor(time * 0.9);
    wanted.x += Math.sin(jump * 12.9) * 0.05;
    wanted.y += Math.sin(jump * 7.7) * 0.03;
    wanted.normalize();
    const angle = wanted.angleTo(ahead);
    if (angle > FURTHEST) wanted.lerpVectors(ahead, wanted, FURTHEST / angle).normalize();
    this.way.lerp(wanted, 1 - Math.exp(-18 * seconds)).normalize();
    for (const ball of this.balls) ball.quaternion.setFromUnitVectors(FORWARD, this.way);
    const since = time % 3.7;
    this.blink.value = since < 0.16 ? Math.sin((since / 0.16) * Math.PI) : 0;
  }
}
