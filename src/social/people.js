import { portrait } from './portrait.js';

/**
 * Made-up people for the preview: room hosts, chatters, friends. Everything
 * that shows them is labelled "Preview". The server step replaces this file.
 */
export const PEOPLE = [
  { id: 'preview-1', name: 'Mara Voss', color: '#0e9f8e', look: ['#e9b893', '#3a2418', 1], followsYou: true },
  { id: 'preview-2', name: 'Kai Lindqvist', color: '#1d7fd1', look: ['#f2cba8', '#c9a25c', 0], followsYou: false },
  { id: 'preview-3', name: 'Soren Achterberg', color: '#a2622a', followsYou: false },
  { id: 'preview-4', name: 'Priya Raman', color: '#7a4bd0', look: ['#b57b52', '#17110f', 2], followsYou: true },
  { id: 'p-nadia', name: 'Nadia', color: '#c2417c', look: ['#d79c74', '#20150f', 2], followsYou: true },
  { id: 'p-bram', name: 'Bram', color: '#3d6fb4', look: ['#f0c6a2', '#8a4b24', 3], followsYou: true },
  { id: 'p-yuki', name: 'Yuki', color: '#b4562f', look: ['#f3d2b3', '#12100f', 1], followsYou: true },
  { id: 'p-lumi', name: 'Lumi', color: '#2a8c6a', followsYou: true },
  { id: 'p-teo', name: 'Teo', color: '#4b5bc4', look: ['#8a5a3c', '#0f0c0b', 0], followsYou: true },
  { id: 'p-ines', name: 'Ines K', color: '#a13d9a', look: ['#e4b18a', '#5b2f1a', 2], followsYou: true },
  { id: 'p-hugo', name: 'Hugo', color: '#5f7a2c', followsYou: false },
  { id: 'p-juno', name: 'Juno', color: '#c0762b', look: ['#6f4630', '#0d0a09', 1], followsYou: false },
  { id: 'p-pax', name: 'Pax', color: '#2f7f93', followsYou: false },
  { id: 'p-oren', name: 'Oren', color: '#7b5a3e', look: ['#dca880', '#2b1a10', 3], followsYou: false },
  { id: 'p-dario', name: 'Dario', color: '#8f3b3b', look: ['#e2ae86', '#191210', 0], followsYou: false },
  { id: 'p-vee', name: 'Vee', color: '#46699b', followsYou: false },
  { id: 'p-cleo', name: 'Cleo', color: '#9a5fc0', look: ['#a86f4a', '#21130c', 2], followsYou: false },
].map(({ look, ...person }) => ({ ...person, photo: look ? portrait(person.color, ...look) : null }));

const byId = new Map(PEOPLE.map((person) => [person.id, person]));
const byName = new Map(PEOPLE.map((person) => [person.name, person]));

export const personById = (id) => byId.get(id);
export const personNamed = (name) => byName.get(name) ?? { id: null, name, color: '#4a5a75', photo: null };

/** Friends the preview starts with, so there is someone to write to. */
export const STARTING_FOLLOWS = ['p-nadia', 'p-bram', 'p-yuki', 'p-lumi'];
