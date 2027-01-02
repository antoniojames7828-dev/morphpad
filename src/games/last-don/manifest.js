import coverUrl from './assets/cover.webp';
import titleUrl from './assets/title.webp';

export const LAST_DON = {
  id: 'last-don',
  name: 'Last Don',
  version: '0.2.0',
  orientation: 'landscape',
  maxPlayers: 10,
  controls: 'shooter',
  firstLook: true,
  title: titleUrl,
  ownBody: true,
  description: 'First look: the harbour in the rain, with Apex',
  cover: `<img src="${coverUrl}" alt="">`,
  load: () => import('./game.js'),
};
