import { RegExpMatcher, TextCensor, asteriskCensorStrategy, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { Refusal } from './http.js';

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const censor = new TextCensor().setStrategy(asteriskCensorStrategy());
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|io|gg|me|link|xyz|ru|app|site|shop)\b\S*/gi;

/** Removes control characters and doubled spaces. */
export function tidy(text, longest) {
  if (typeof text !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return [...text.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, longest).join('');
}

/** What others see: bad words become stars. In public chat, links are taken out too. */
export function clean(text, { links = true } = {}) {
  const shown = links ? text : text.replace(LINK, '[link removed]');
  return censor.applyTo(shown, matcher.getAllMatches(shown));
}

/** Names cannot be changed to stars, so a bad one is refused. */
export function checkedName(value, { shortest, longest, pattern, what }) {
  const name = tidy(value, longest + 1);
  const size = [...name].length;
  if (size < shortest || size > longest || (pattern && !pattern.test(name))) {
    throw new Refusal(400, 'bad-name', `Choose a ${what} of ${shortest} to ${longest} letters or numbers.`);
  }
  if (matcher.hasMatch(name) || /morphpad|admin|moderator/i.test(name)) throw new Refusal(400, 'bad-name', `That ${what} is not allowed.`);
  return name;
}
