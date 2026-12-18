import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../learning/static/learning/hoops.js';

function advance(match, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) match.step(1 / 60);
}

test('a pass transfers control without resetting the shot clock', () => {
  const m = new Match();
  m.action('pass');
  advance(m, .7);
  assert.equal(m.control, 1);
  assert.equal(m.handler, 1);
  assert.ok(m.clock < 23.4);
  assert.equal(m.passer, m.players[0]);
});

test('open three released before the buzzer counts after it', () => {
  const m = new Match();
  m.time = .8;
  m.period = 4;
  m.action('shoot');
  advance(m, .75);
  Object.assign(m.owner, { x: 19.4, y: 7.5 });
  for (const defender of m.players.slice(2)) defender.x = 5;
  m.release();
  advance(m, .1);
  assert.equal(m.time, 0);
  assert.equal(m.phase, 'live');
  advance(m, 1);
  assert.deepEqual(m.score, [3, 0]);
  assert.equal(m.phase, 'final');
});

test('an early miss produces a live rebound and a fresh clock', () => {
  const m = new Match();
  m.action('shoot');
  m.release();
  assert.equal(m.flight.made, false);
  advance(m, 1.9);
  assert.equal(m.owner.stats.boards, 1);
  assert.equal(m.players[0].stats.attempts, 1);
  assert.ok(m.clock > 13);
});

test('a violation turns the ball over and activates defensive controls', () => {
  const m = new Match();
  m.clock = .01;
  m.step(1 / 60);
  assert.equal(m.onOffense, false);
  assert.equal(m.players[0].stats.losses, 1);
  m.action('pass');
  assert.equal(m.control, 1);
  m.action('shoot');
  assert.ok(m.players[1].jump > 0);
  assert.equal(m.hold, null);
});

test('steal and lob are separate actions on opposite possessions', () => {
  const m = new Match();
  Object.assign(m.players[1], { x: 25, y: 7 });
  m.action('steal');
  assert.equal(m.flight, null);
  m.action('lob');
  assert.equal(m.flight.kind, 'lob');
  m.checkBall(1);
  const defender = m.players[m.control];
  m.action('lob');
  assert.equal(defender.reach, 0);
  m.action('steal');
  assert.ok(defender.reach > 0);
});

test('a tie after regulation starts a 30-second overtime', () => {
  const m = new Match();
  m.period = 4;
  m.time = .01;
  m.step(1 / 60);
  assert.equal(m.phase, 'break');
  advance(m, 2.3);
  assert.equal(m.period, 5);
  assert.ok(m.time > 29 && m.time <= 30);
});

test('CPU play finishes with a winner and consistent player totals', t => {
  let seed = 837;
  t.mock.method(Math, 'random', () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const m = new Match([2, 3, 6, 7], true);
  advance(m, 360);
  assert.equal(m.phase, 'final');
  assert.notEqual(...m.score);
  for (const team of [0, 1]) {
    const pair = m.players.filter(p => p.team === team);
    assert.equal(pair.reduce((sum, p) => sum + p.stats.pts, 0), m.score[team]);
    assert.ok(pair.every(p => p.stats.pts === p.stats.fg * 2 + p.stats.threes));
    assert.ok(pair.some(p => p.stats.attempts > 0));
  }
});
