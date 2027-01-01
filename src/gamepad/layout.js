/**
 * Shooter layout. Positions are the centre of each button, measured from the
 * named bottom corner. One unit is 1% of the screen height (see --u in
 * gamepad.css), so the layout keeps its shape on every phone.
 */
export const SHOOTER_BUTTONS = [
  { id: 'stand', label: 'Stand', icon: 'stand', side: 'left', x: 50, y: 33, size: 13 },
  { id: 'kneel', label: 'Kneel', icon: 'kneel', side: 'left', x: 50, y: 16, size: 13 },

  { id: 'fire', label: 'Fire', icon: 'fire', side: 'right', x: 17, y: 32, size: 24, tone: 'fire', aims: true },
  { id: 'aim', label: 'Aim', icon: 'aim', side: 'right', x: 17, y: 55, size: 15, aims: true },
  { id: 'jump', label: 'Jump', icon: 'jump', side: 'right', x: 38, y: 42, size: 14 },
  { id: 'crouch', label: 'Crouch', icon: 'crouch', side: 'right', x: 39, y: 24, size: 14 },
  { id: 'reload', label: 'Reload', icon: 'reload', side: 'right', x: 35, y: 60, size: 13 },
  { id: 'mode', label: 'Fire mode', icon: 'mode', side: 'right', x: 53, y: 52, size: 13 },
  { id: 'grenade', label: 'Grenade', icon: 'grenade', side: 'right', x: 55, y: 35, size: 13 },
  { id: 'swap', label: 'Swap', icon: 'swap', side: 'right', x: 57, y: 19.5, size: 13 },
];
