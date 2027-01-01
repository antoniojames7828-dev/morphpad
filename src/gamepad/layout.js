/**
 * Shooter layout, arranged like docs/gamepad.png. The picture is drawn for a
 * large screen, so buttons are bigger here to fit real thumbs. Positions are
 * the centre of each button, measured from the named bottom corner. One unit
 * is 1% of the screen height (see --u in gamepad.css).
 */
export const SHOOTER_BUTTONS = [
  { id: 'stand', label: 'Stand', icon: 'stand', side: 'left', x: 7, y: 64, size: 12.5 },
  { id: 'kneel', label: 'Kneel', icon: 'kneel', side: 'left', x: 7, y: 50, size: 12.5 },

  { id: 'aim', label: 'Aim', icon: 'aim', side: 'right', x: 22, y: 62.5, size: 12.5, aims: true },
  { id: 'crouch', label: 'Crouch', icon: 'crouch', side: 'right', x: 7, y: 62.5, size: 12.5 },
  { id: 'jump', label: 'Jump', icon: 'jump', side: 'right', x: 7, y: 47, size: 12.5 },
  { id: 'mode', label: 'Fire mode', icon: 'mode', side: 'right', x: 24, y: 47.5, size: 12.5 },
  { id: 'reload', label: 'Reload', icon: 'reload', side: 'right', x: 40, y: 42, size: 12.5 },
  { id: 'fire', label: 'Fire', icon: 'fire', side: 'right', x: 25.5, y: 28, size: 22, tone: 'fire', aims: true },
  { id: 'grenade', label: 'Grenade', icon: 'grenade', side: 'right', x: 7, y: 30, size: 12.5 },
  { id: 'swap', label: 'Swap weapon', icon: 'swap', side: 'right', x: 44, y: 23, size: 12.5 },
];

/**
 * Car layout: left thumb steers, right thumb drives. Gas has the best spot.
 * With tilt steering, `left` and `right` are hidden.
 */
export const CAR_BUTTONS = [
  { id: 'left', label: 'Steer left', icon: 'left', side: 'left', x: 12, y: 15, size: 23 },
  { id: 'right', label: 'Steer right', icon: 'right', side: 'left', x: 39, y: 15, size: 23 },
  { id: 'horn', label: 'Horn', icon: 'horn', side: 'left', x: 7, y: 41, size: 12.5 },
  { id: 'camera', label: 'Change camera', icon: 'camera', side: 'left', x: 24, y: 41, size: 12.5 },

  { id: 'gas', label: 'Gas', icon: 'gas', side: 'right', x: 13, y: 21, size: 25, tone: 'gas', caption: 'GAS' },
  { id: 'brake', label: 'Brake and reverse', icon: 'brake', side: 'right', x: 41, y: 15, size: 19, caption: 'BRAKE' },
  { id: 'drift', label: 'Drift', icon: 'drift', side: 'right', x: 36, y: 38, size: 15, caption: 'DRIFT' },
  { id: 'boost', label: 'Boost', icon: 'boost', side: 'right', x: 13, y: 47, size: 15, tone: 'boost', caption: 'BOOST' },
];
