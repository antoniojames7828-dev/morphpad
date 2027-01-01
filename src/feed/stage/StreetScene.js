import * as THREE from 'three';
import { Street } from '../../games/car-test/street.js';

/** The street circuit, driven by a simple computer driver. */
export class StreetScene extends Street {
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
}
