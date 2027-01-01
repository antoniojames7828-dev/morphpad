import { Gamepad } from './Gamepad.js';
import { CarPad } from './CarPad.js';

/** Every controller the app has. A game names the one it needs in its manifest. */
const CONTROLLERS = { shooter: Gamepad, car: CarPad };

/** @returns the controller class, or undefined when this app is too old for the game */
export function controllerFor(name) {
  return Object.hasOwn(CONTROLLERS, name) ? CONTROLLERS[name] : undefined;
}
