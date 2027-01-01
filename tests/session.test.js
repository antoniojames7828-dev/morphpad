import { expect, it } from 'vitest';
import { SampleSession, SoloSession } from '../src/social/SampleSession.js';

it('nobody joins until the host accepts', () => {
  const session = new SampleSession({ most: 10 });
  session.update(1);
  expect(session.request).toBeNull();
  session.update(8);
  expect(session.request.name).toBe('Oren');
  expect(session.players).toHaveLength(9);
  session.accept();
  expect(session.players).toHaveLength(10);
  expect(session.joined.name).toBe('Oren');
  expect(session.request).toBeNull();
});

it('a declined player stays out and does not ask again', () => {
  const session = new SampleSession({ most: 10 });
  session.update(8);
  session.decline();
  session.update(60);
  expect(session.request).toBeNull();
  expect(session.players).toHaveLength(9);
});

it('a full game lets nobody else in', () => {
  const session = new SampleSession({ most: 4 });
  session.update(8);
  expect(session.players).toHaveLength(4);
  expect(session.accept()).toBe(false);
  expect(session.players).toHaveLength(4);
});

it('playing alone makes nobody up', () => {
  const session = new SoloSession();
  session.update(60);
  expect(session.players).toHaveLength(0);
});
