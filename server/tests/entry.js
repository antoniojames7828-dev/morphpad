// The real server with a stand-in for Google, used only by the tests.
import { createApp } from '../src/app.js';

export { Hub } from '../src/Hub.js';
export { Room } from '../src/Room.js';

export default createApp({ verifyGoogle: async (token) => (token.startsWith('google:') ? { id: token.slice(7) } : null) });
