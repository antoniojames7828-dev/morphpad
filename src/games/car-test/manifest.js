export const CAR_TEST = {
  id: 'car-test',
  name: 'Car test',
  version: '1.2.0',
  orientation: 'landscape',
  maxPlayers: 10,
  controls: 'car',
  samplePlayers: true,
  controlTest: true,
  description: 'Try the car buttons on a neon circuit',
  cover: `<svg viewBox="0 0 320 150" aria-hidden="true"><defs><linearGradient id="car-sky" x2="0" y2="1"><stop stop-color="#121a3a"/><stop offset="1" stop-color="#3b3f86"/></linearGradient></defs>
    <rect width="320" height="150" fill="url(#car-sky)"/><path d="M0 92V40h34v-14h30v40h26V30h38v62zM320 92V34h-30V18h-34v42h-28V44h-30v48z" fill="#0d1226"/>
    <g fill="#e8b878" opacity=".7"><path d="M8 48h5v5H8zM20 60h5v5h-5zM42 36h5v5h-5zM96 42h5v5h-5zM110 56h5v5h-5zM262 28h5v5h-5zM300 46h5v5h-5zM206 54h5v5h-5z"/></g>
    <path d="M118 92h84l118 58H0z" fill="#232a3a"/><path d="M118 92 0 150M202 92l118 58" stroke="#27e5ff" stroke-width="3"/><path d="M160 96v10M160 114v36" stroke="#dfe8ee" stroke-width="4"/>
    <path d="M92 128c0-12 8-16 16-17l12-14c2-3 6-4 10-4h26c5 0 9 1 11 4l10 14c9 1 17 5 17 17v8H92z" fill="#e8742c"/><path d="M121 110l8-10c1-1 3-2 5-2h19c3 0 4 1 5 2l8 10z" fill="#121923"/>
    <path d="M100 119h86" stroke="#ff2b3f" stroke-width="5" stroke-linecap="round"/><path d="M98 134h22v8H98zM166 134h22v8h-22z" fill="#08090c"/></svg>`,
  load: () => import('./game.js'),
};
