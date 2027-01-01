import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createApp } from './app.js';

export { Hub } from './Hub.js';
export { Room } from './Room.js';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** Checks that Google really signed this, for this app. Only the account number is kept. */
async function verifyGoogle(idToken, env) {
  if (!env.GOOGLE_CLIENT_ID) return null;
  try {
    const { payload } = await jwtVerify(idToken, googleKeys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: env.GOOGLE_CLIENT_ID,
    });
    return payload.sub ? { id: payload.sub } : null;
  } catch {
    return null;
  }
}

export default createApp({ verifyGoogle });
