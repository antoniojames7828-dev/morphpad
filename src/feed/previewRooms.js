/**
 * Sample rooms for trying the feed before there is a server. Everyone here is
 * made up, every room is labelled "Preview" on screen, and nothing is sent
 * anywhere. The server step replaces this file with real rooms. A room's id is
 * also its host's id in `social/people.js`.
 */
import ruinOne from './posters/ruin-1.webp';
import streetOne from './posters/street-1.webp';
import ruinTwo from './posters/ruin-2.webp';
import streetTwo from './posters/street-2.webp';

export const PREVIEW_ROOMS = [
  {
    id: 'preview-1', host: 'Mara Voss', game: 'Ruin practice', title: 'Warming up, ask me anything',
    viewers: 128, comments: 308, likes: 2340, players: 3, maxPlayers: 10, answer: 'accept', scene: { kind: 'ruin', view: 1 }, poster: ruinOne,
    chat: [
      ['Teo', 'that reload was so clean'], ['Ines K', 'what look speed do you play on?'], ['Mara Voss', '1.4, and I drag the fire button to aim'],
      ['Juno', 'the rain looks great'], ['Pax', 'left side! left side!'], ['Teo', 'called it'], ['Ines K', 'trying 1.4 now'],
      ['Oren', 'can I join the next round?'], ['Mara Voss', 'sure, tap Request to join'], ['Juno', 'nice shot'],
    ],
  },
  {
    id: 'preview-2', host: 'Kai Lindqvist', game: 'Street racing', title: 'Night laps, chill chat',
    viewers: 86, comments: 141, likes: 1175, players: 2, maxPlayers: 8, answer: 'accept', scene: { kind: 'street', view: 1 }, poster: streetOne,
    chat: [
      ['Lumi', 'these lights though'], ['Dario', 'brake later into that bend'], ['Kai Lindqvist', 'I keep saying that and then not doing it'],
      ['Lumi', 'haha same'], ['Vee', 'what car is this?'], ['Kai Lindqvist', 'just the test car for now'], ['Dario', 'smooth lap'], ['Vee', 'one more!'],
    ],
  },
  {
    id: 'preview-3', host: 'Soren Achterberg', game: 'Ruin practice', title: 'Pistol only challenge',
    viewers: 1420, comments: 2810, likes: 18600, players: 10, maxPlayers: 10, answer: 'decline', scene: { kind: 'ruin', view: 2 }, poster: ruinTwo,
    chat: [
      ['Nadia', 'pistol only is brave'], ['Bram', '12 rounds, 9 targets, no pressure'], ['Soren Achterberg', 'I regret this already'],
      ['Nadia', 'you got this'], ['Yuki', 'is the game full?'], ['Soren Achterberg', 'full right now, sorry'], ['Bram', 'so close!'], ['Yuki', 'rematch'],
    ],
  },
  {
    id: 'preview-4', host: 'Priya Raman', game: 'Street racing', title: 'Learning the track from above',
    viewers: 43, comments: 64, likes: 512, players: 4, maxPlayers: 8, answer: 'accept', scene: { kind: 'street', view: 2 }, poster: streetTwo,
    chat: [
      ['Hugo', 'never seen the track from up here'], ['Priya Raman', 'it helps so much with the long corner'], ['Cleo', 'oh that is a tight one'],
      ['Hugo', 'first time here, hello'], ['Priya Raman', 'welcome Hugo!'], ['Cleo', 'good line'], ['Hugo', 'following'],
    ],
  },
];
