import { describe, expect, it } from 'vitest';
import { Inbox } from '../src/inbox/Inbox.js';
import { Social } from '../src/feed/social.js';
import { STARTING_FOLLOWS } from '../src/social/people.js';

const storage = (start = {}) => {
  const data = { ...start };
  return { getItem: (key) => data[key] ?? null, setItem: (key, value) => { data[key] = value; } };
};
const setup = (saved = storage()) => {
  const friends = new Social(saved, STARTING_FOLLOWS);
  const waiting = [];
  const inbox = new Inbox({ friends, storage: saved, later: (run) => waiting.push(run) });
  return { inbox, friends, saved, arrive: () => waiting.splice(0).forEach((run) => run()) };
};

describe('who can write', () => {
  it('needs both to follow each other', () => {
    const { inbox, friends } = setup();
    expect(inbox.canMessage('p-nadia')).toBe(true);
    expect(inbox.canMessage('p-teo')).toBe(false);
    expect(inbox.send('p-teo', 'hi')).toBe(false);
    friends.toggleFollow('p-teo');
    expect(inbox.send('p-teo', 'hi')).toBe(true);
    // Following someone who does not follow back is not enough.
    friends.toggleFollow('p-hugo');
    expect(inbox.canMessage('p-hugo')).toBe(false);
    expect(inbox.canMessage('nobody')).toBe(false);
  });

  it('stops after unfollowing or blocking, and no late answer slips in', () => {
    const { inbox, friends, arrive } = setup();
    inbox.send('p-bram', 'hi');
    friends.block('Bram');
    const before = inbox.chatWith('p-bram').messages.length;
    arrive();
    expect(inbox.chatWith('p-bram').messages).toHaveLength(before);
    expect(inbox.conversations().map(({ person }) => person)).not.toContain('p-bram');
    friends.toggleFollow('p-nadia');
    expect(inbox.send('p-nadia', 'hi')).toBe(false);
  });
});

describe('unread counts', () => {
  it('go down when read, and up when something arrives unseen', () => {
    const { inbox, arrive } = setup();
    const start = inbox.unread;
    inbox.open('p-nadia');
    expect(inbox.unread).toBe(start - 2);
    inbox.send('p-nadia', 'yes');
    arrive();
    expect(inbox.unread).toBe(start - 2);
    inbox.send('p-nadia', 'still there?');
    inbox.close();
    arrive();
    expect(inbox.unread).toBe(start - 1);
    inbox.openSection('likes');
    expect(inbox.unread).toBe(start - 3);
  });

  it('leave out blocked people', () => {
    const { inbox, friends } = setup();
    const start = inbox.unread;
    friends.block('Nadia');
    expect(inbox.unread).toBe(start - 2);
  });
});

it('remembers chats, reads and answers', () => {
  const { inbox, saved } = setup();
  inbox.open('p-yuki');
  inbox.send('p-yuki', 'hello again');
  inbox.openSection('news');
  inbox.answer('r1', true);
  const again = setup(saved).inbox;
  expect(again.chatWith('p-yuki').messages.at(-1)).toEqual({ from: 'me', text: 'hello again' });
  expect(again.unread).toBe(inbox.unread);
  expect(again.answers.get('r1')).toBe('yes');
});

it('survives broken saved data', () => {
  for (const broken of ['{oops', '[]', '{"chats":[null,{"person":"x"},{"person":"p-yuki","extra":[1]}],"answers":[3],"read":7}']) {
    expect(setup(storage({ 'morphpad.inbox': broken })).inbox.unread).toBeGreaterThan(0);
  }
});

it('the newest chat comes first', () => {
  const { inbox } = setup();
  inbox.send('p-yuki', 'hi');
  expect(inbox.conversations()[0].person).toBe('p-yuki');
});

it('an older version gets its starting friends once', () => {
  const saved = storage({ 'morphpad.social': '{"followed":["preview-1"],"blocked":[]}' });
  const first = new Social(saved, STARTING_FOLLOWS);
  expect(first.isFollowing('p-nadia')).toBe(true);
  first.toggleFollow('p-nadia');
  expect(new Social(saved, STARTING_FOLLOWS).isFollowing('p-nadia')).toBe(false);
  expect(new Social(saved, STARTING_FOLLOWS).isFollowing('preview-1')).toBe(true);
});
