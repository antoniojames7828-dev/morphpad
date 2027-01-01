import { describe, expect, it, vi } from 'vitest';
import { DoubleTap } from '../src/feed/likes.js';
import { Social } from '../src/feed/social.js';
import { JoinRequest } from '../src/feed/JoinRequest.js';
import { cleanMessage } from '../src/feed/Composer.js';

const storage = (start = {}) => {
  const data = { ...start };
  return { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
};

describe('double tap', () => {
  it('needs two quick taps in the same place', () => {
    const taps = new DoubleTap();
    expect(taps.tap(100, 100, 0)).toBe(false);
    expect(taps.tap(104, 98, 200)).toBe(true);
    expect(taps.tap(104, 98, 900)).toBe(false);
    expect(taps.tap(300, 98, 1000)).toBe(false);
  });
});

describe('follows and blocks', () => {
  it('are remembered on the phone', () => {
    const saved = storage();
    const first = new Social(saved);
    expect(first.toggleFollow('a')).toBe(true);
    first.block('Pax');
    const second = new Social(saved);
    expect(second.isFollowing('a')).toBe(true);
    expect(second.isBlocked('Pax')).toBe(true);
    expect(second.toggleFollow('a')).toBe(false);
  });

  it('survive broken saved data', () => {
    expect(new Social(storage({ 'morphpad.social': '{oops' })).followed.size).toBe(0);
    expect(new Social(storage({ 'morphpad.social': '{"followed":7}' })).followed.size).toBe(0);
  });
});

describe('request to join', () => {
  const ask = () => {
    let reply;
    const states = [];
    const stop = vi.fn();
    const request = new JoinRequest({ answer: (done) => { reply = done; return stop; }, onChange: (state) => states.push(state) });
    return { request, states, stop, reply: (accepted) => reply(accepted) };
  };

  it('joins only after the host accepts', () => {
    const { request, states, reply } = ask();
    request.send();
    expect(request.state).toBe('waiting');
    reply(true);
    expect(states).toEqual(['waiting', 'accepted']);
  });

  it('can be declined and asked again', () => {
    const { request, reply } = ask();
    request.send();
    reply(false);
    expect(request.state).toBe('declined');
    request.send();
    expect(request.state).toBe('waiting');
  });

  it('a late answer to a cancelled request does nothing', () => {
    const { request, stop, reply } = ask();
    request.send();
    request.cancel();
    reply(true);
    expect(stop).toHaveBeenCalled();
    expect(request.state).toBe('none');
  });
});

it('messages are tidied and kept short', () => {
  expect(cleanMessage('  hi \n there ')).toBe('hi there');
  expect(cleanMessage('   ')).toBe('');
  expect(cleanMessage('x'.repeat(400))).toHaveLength(150);
});
