import { pushOut, groundUnder } from '../controller-test/physics.js';
import { BOXES, EDGES, START, keepInside } from './map.js';

const RADIUS = 0.34;
const EYE = { stand: 1.7, crouch: 1.18, kneel: 0.95 };
const SPEED = { stand: 3.1, crouch: 1.7, kneel: 1.2 };
const RUN = 5.4;
const SLIDE = { speed: 7, seconds: 0.85, eye: 0.82 };
const GRAVITY = 19;
const JUMP = 5.6;
/** How far down a neck bends: far enough to see one's own boots. */
export const LOOK_DOWN = 1.45;
const STEP_LENGTH = 0.82;
const SOLID = [...BOXES, ...EDGES];
const ease = (rate, seconds) => 1 - Math.exp(-rate * seconds);

/** Walking, running, crouching and jumping through the harbour; draws nothing. */
export class Player {
  constructor() {
    this.position = { x: START.x, y: 0, z: START.z };
    this.velocity = { x: 0, z: 0 };
    this.yaw = START.yaw;
    this.pitch = 0;
    this.stance = 'stand';
    this.eye = EYE.stand;
    this.fall = 0;
    this.onGround = true;
    this.running = false;
    this.stride = 0;
    this.landing = 0;
    /** Seconds of sliding left. */
    this.sliding = 0;
  }

  turn(x, y, speed, inverted) {
    this.yaw -= x * speed;
    this.pitch = Math.max(-LOOK_DOWN, Math.min(1.35, this.pitch - y * speed * (inverted ? -1 : 1)));
  }

  slide() {
    const speed = Math.hypot(this.velocity.x, this.velocity.z) || 1;
    this.velocity.x *= SLIDE.speed / speed;
    this.velocity.z *= SLIDE.speed / speed;
    this.sliding = SLIDE.seconds;
    this.stance = 'crouch';
  }

  /** How fast the body moves to its own right and ahead, in metres a second. */
  get move() {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const { x, z } = this.velocity;
    return { side: x * cos - z * sin, ahead: -x * sin - z * cos };
  }

  /** @returns {{steps:number, landed:boolean}} feet touching the ground, for the sounds */
  update(seconds, input, aim) {
    for (const stance of ['stand', 'kneel']) if (input.pressed.has(stance)) this.stance = stance;
    if (input.pressed.has('crouch')) {
      // Crouch while running: slide on the wet stones and end up crouching.
      if (this.running && this.onGround) this.slide();
      else this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
    }
    if (input.pressed.has('jump') && this.onGround) {
      if (this.stance === 'stand') {
        this.fall = JUMP;
        this.onGround = false;
      }
      this.stance = 'stand';
      this.sliding = 0;
    }
    const { x, y, sprint } = input.move;
    this.running = sprint && y > 0.3 && !input.held.has('aim') && !input.held.has('fire');
    this.sliding = Math.max(0, this.sliding - seconds);
    const sliding = this.sliding > 0;
    if (sliding) this.running = false;
    if (this.running) this.stance = 'stand';
    const speed = (this.running ? RUN : SPEED[this.stance]) * (1 - aim * 0.45);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // A person with gear needs a moment to start and to stop.
    const grip = ease(sliding ? 1.3 : this.onGround ? 11 : 2, seconds);
    this.velocity.x += ((x * cos - y * sin) * speed - this.velocity.x) * grip;
    this.velocity.z += ((-x * sin - y * cos) * speed - this.velocity.z) * grip;
    const before = { x: this.position.x, z: this.position.z };
    this.position.x += this.velocity.x * seconds;
    this.position.z += this.velocity.z * seconds;
    pushOut(this.position, RADIUS, SOLID);
    keepInside(this.position, RADIUS);

    let landed = false;
    const ground = groundUnder(this.position.x, this.position.z, this.position.y, BOXES);
    if (this.onGround && this.position.y > ground + 0.01) this.onGround = false;
    if (!this.onGround) {
      this.fall -= GRAVITY * seconds;
      this.position.y += this.fall * seconds;
      if (this.position.y <= ground && this.fall <= 0) {
        landed = this.fall < -2.5;
        this.landing = Math.min(1, -this.fall / 8);
        this.position.y = ground;
        this.fall = 0;
        this.onGround = true;
      }
    }
    this.landing *= 1 - ease(8, seconds);
    this.eye += ((sliding ? SLIDE.eye : EYE[this.stance]) - this.eye) * ease(11, seconds);
    const moved = Math.hypot(this.position.x - before.x, this.position.z - before.z);
    const stepsBefore = Math.floor(this.stride / STEP_LENGTH);
    if (this.onGround && !sliding) this.stride += moved * (this.running ? 0.8 : 1);
    return { steps: Math.floor(this.stride / STEP_LENGTH) - stepsBefore, landed };
  }
}
