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
