import { PEOPLE } from './people.js';
import { social } from '../feed/social.js';

/** People you can write to and invite: you follow each other, and nobody is blocked. */
export function friends() {
  return PEOPLE.filter(({ id, name, followsYou }) => followsYou && social.isFollowing(id) && !social.isBlocked(name));
}
