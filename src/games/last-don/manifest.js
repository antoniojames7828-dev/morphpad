import coverUrl from './assets/cover.webp';

export const LAST_DON = {
  id: 'last-don',
  name: 'Last Don',
  version: '0.1.0',
  orientation: 'landscape',
  maxPlayers: 10,
  controls: 'shooter',
  firstLook: true,
  description: 'First look: one corner of the harbour, in the rain',
  cover: `<img src="${coverUrl}" alt="">`,
  load: () => import('./game.js'),
};
