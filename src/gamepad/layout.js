/**
 * The MorphPad controller: one layout for every game, and later for the phone
 * as a TV or laptop controller. Arranged like docs/mockup.jpg, with buttons a
 * little larger than drawn so thumbs can hit them.
 *
 * Positions are the centre of each button, measured from the named bottom
 * corner. One unit is 1% of the screen height (see --u in gamepad.css).
 */
const DPAD = { x: 41, y: 21, reach: 12.6, size: 12.4 };
const FACE = { x: 22.5, y: 46.5, reach: 12.8, size: 13.6 };

export const PAD_BUTTONS = [
  { key: 'lb', side: 'left', x: 12, y: 74, width: 24, height: 13 },
  { key: 'rb', side: 'right', x: 12, y: 74, width: 24, height: 13 },

  { key: 'up', side: 'left', x: DPAD.x, y: DPAD.y + DPAD.reach, width: DPAD.size, height: DPAD.size },
  { key: 'down', side: 'left', x: DPAD.x, y: DPAD.y - DPAD.reach, width: DPAD.size, height: DPAD.size },
  { key: 'left', side: 'left', x: DPAD.x - DPAD.reach, y: DPAD.y, width: DPAD.size, height: DPAD.size },
  { key: 'right', side: 'left', x: DPAD.x + DPAD.reach, y: DPAD.y, width: DPAD.size, height: DPAD.size },

  { key: 'y', side: 'right', x: FACE.x, y: FACE.y + FACE.reach, width: FACE.size, height: FACE.size },
  { key: 'x', side: 'right', x: FACE.x + FACE.reach, y: FACE.y, width: FACE.size, height: FACE.size },
  { key: 'b', side: 'right', x: FACE.x - FACE.reach, y: FACE.y, width: FACE.size, height: FACE.size },
  { key: 'a', side: 'right', x: FACE.x, y: FACE.y - FACE.reach, width: FACE.size, height: FACE.size },
];

/**
 * What each button does in each kind of game: the action a game receives, and
 * the small word shown on the button. On a Bluetooth or USB gamepad the triggers
 * LT and RT do the same as LB and RB, unless a scheme gives `lt` or `rt` a job.
 */
export const SCHEMES = {
  shooter: {
    lb: ['aim', 'Aim'],
    rb: ['fire', 'Fire'],
    a: ['jump', 'Jump'],
    b: ['crouch', 'Crouch'],
    x: ['reload', 'Reload'],
    y: ['swap', 'Swap'],
    up: ['stand', 'Stand'],
    down: ['kneel', 'Kneel'],
    left: ['mode', 'Mode'],
    right: ['grenade', 'Grenade'],
    leftStick: 'Move',
    rightStick: 'Look',
  },
  car: {
    lb: ['brake', 'Brake'],
    rb: ['boost', 'Boost'],
    a: ['gas', 'Gas'],
    // Kept on the trigger, where pulling it halfway drives slower.
    rt: ['gas', 'Gas'],
    b: ['drift', 'Drift'],
    x: ['horn', 'Horn'],
    y: ['camera', 'Camera'],
    up: ['reset', 'Reset'],
    down: ['behind', 'Behind'],
    left: ['peekLeft', 'Left'],
    right: ['peekRight', 'Right'],
    leftStick: 'Steer',
    rightStick: 'Look',
  },
};
