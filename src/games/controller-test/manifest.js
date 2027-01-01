export const CONTROLLER_TEST = {
  id: 'controller-test',
  name: 'Controller test',
  version: '1.0.0',
  orientation: 'landscape',
  maxPlayers: 1,
  controls: 'shooter',
  description: 'Try every button on a rooftop target range',
  cover: `<svg viewBox="0 0 320 150" aria-hidden="true">
    <rect width="320" height="150" fill="#14304a"/><path d="M0 96h320v54H0z" fill="#0f2236"/>
    <path d="M28 96V52h38v44M84 96V34h30v62M206 96V44h34v52M258 96V62h40v34" fill="#0c1c2e"/>
    <g fill="none" stroke="#10b981" stroke-width="5"><circle cx="160" cy="70" r="30"/><circle cx="160" cy="70" r="13"/></g>
    <path d="M160 26v20M160 94v20M116 70h20M184 70h20" stroke="#67e8f9" stroke-width="4" stroke-linecap="round"/></svg>`,
  load: () => import('./game.js'),
};
