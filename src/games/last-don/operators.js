import ghost from './assets/op_ghost.webp';
import doc from './assets/op_doc.webp';
import anvil from './assets/op_anvil.webp';
import shadow from './assets/op_shadow.webp';
import fuse from './assets/op_fuse.webp';
import vortex from './assets/op_vortex.webp';
import apex from './assets/op_apex.webp';

/** The ten soldiers of Last Don. Only those marked `ready` can be played. */
export const OPERATORS = [
  { id: 'apex', name: 'Apex', role: 'Breacher', about: 'First through every door. Calm, quick and close to the target.', face: apex, ready: true },
  { id: 'ghost', name: 'Ghost', role: 'Recon', about: 'Sees everything from the rooftops and is never seen.', face: ghost },
  { id: 'doc', name: 'Doc', role: 'Medic', about: 'Gets the squad back on its feet under fire.', face: doc },
  { id: 'anvil', name: 'Anvil', role: 'Heavy', about: 'Holds a street alone when he has to.', face: anvil },
  { id: 'shadow', name: 'Shadow', role: 'Infiltrator', about: 'Works in the dark, behind their lines.', face: shadow },
  { id: 'fuse', name: 'Fuse', role: 'Sapper', about: 'Opens walls where there is no door.', face: fuse },
  { id: 'phantom', name: 'Phantom', role: 'Hunter', about: 'Follows one target until it is over.', face: null },
  { id: 'vortex', name: 'Vortex', role: 'Commander', about: 'Keeps his head, and keeps the squad together.', face: vortex },
  { id: 'riptide', name: 'Riptide', role: 'Combat diver', about: 'Comes out of the harbour, not down the street.', face: null },
  { id: 'beacon', name: 'Beacon', role: 'Signals', about: 'Hears the other side before they move.', face: null },
];
