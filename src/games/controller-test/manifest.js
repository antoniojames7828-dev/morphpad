export const CONTROLLER_TEST = {
  id: 'controller-test',
  name: 'Controller test',
  version: '1.4.0',
  orientation: 'landscape',
  maxPlayers: 10,
  controls: 'shooter',
  samplePlayers: true,
  controlTest: true,
  description: 'Try the shooter buttons in a rain-soaked ruin',
  cover: `<svg viewBox="0 0 320 150" aria-hidden="true"><defs><linearGradient id="ct-sky" x2="0" y2="1"><stop stop-color="#4b5861"/><stop offset="1" stop-color="#93a0a7"/></linearGradient></defs>
    <rect width="320" height="150" fill="url(#ct-sky)"/><path d="M30 104V58h10v-9h22v16h10v39zM112 104V40h12v-8h20v14h11v58zM196 104V60h24V49h14v55z" fill="#66737b"/>
    <path d="M0 0h320v20l-26 4-12-6-22 10-30-7-18 9-34-8-26 6-30-9-28 8-24-6-22 8L0 22zM0 0h44l-5 60 6 50-7 40H0zM320 0h-38l6 48-7 52 8 50h31z" fill="#2b2e2f"/><path d="M0 104h320v46H0z" fill="#3b4042"/>
    <path d="M70 150v-32l9-8 24 3 15-6 34 5 8 10-4 28z" fill="#55585a"/><path d="M208 126h70M180 138h52" stroke="#8b989e" stroke-width="3"/>
    <g fill="none" stroke="#fff" stroke-width="2.500"><circle cx="186" cy="78" r="17"/><path d="M186 52v14M186 90v14M160 78h14M198 78h14"/></g></svg>`,
  load: () => import('./game.js'),
};
