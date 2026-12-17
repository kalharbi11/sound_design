// SPDX-License-Identifier: GPL-3.0-only
// node --test sequencer/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sequencer, chordName, checkScore, parseMelody, voiceChord } from './sequencer.js';

const score = () => JSON.parse(readFileSync(new URL('./zones.json', import.meta.url)));
/** Plays and tracks what sounds; fails on an off without an on, or an on that is already sounding. */
function play(sequencer, seconds, sounding = new Set(), log = [], dt = 128 / 48000) {
  for (let t = 0; t < seconds; t += dt) {
    for (const e of sequencer.advance(dt)) {
      const id = e.part + e.note;
      assert.equal(sounding.has(id), !e.on, `${id} ${e.on ? 'on' : 'off'} at ${t}`);
      if (e.on) sounding.add(id); else sounding.delete(id);
      log.push({ t, ...e });
    }
  }
  return { sounding, log };
}

test('chords are named from the key', () => {
  const zone = { key: 'C', scale: 'minor' };
  assert.deepEqual([1, 6, 3, 7, 2].map((c) => chordName(zone, c)), ['Cm', 'Ab', 'Eb', 'Bb', 'Ddim']);
  assert.equal(chordName({ key: 'Eb', scale: 'major', chordNotes: 4 }, 5), 'Bb7');
});
test('shared notes stay where they are', () => {
  const cm = voiceChord([0, 3, 7], []);
  const ab = voiceChord([8, 0, 3], cm); // C and Eb are in both
  assert.equal(ab.filter((n) => cm.includes(n)).length, 2, `${cm} -> ${ab}`);
});
test('no stuck or doubled notes while wandering between zones for half an hour', () => {
  const s = new Sequencer(score());
  const sounding = new Set();
  const zones = Object.keys(s.score.zones);
  for (let i = 0; i < 300; i++) {
    s.go(zones[(i * 7 + (i >> 2)) % zones.length], i % 5 === 0);
    play(s, 1 + (i * 37) % 11, sounding, [], 0.01);
    assert.ok([...sounding].filter((n) => n.startsWith('chord')).length <= 4);
  }
  for (const e of s.stop()) sounding.delete(e.part + e.note);
  assert.equal(sounding.size, 0);
});
test('a new zone waits for the next chord, and a bridge chord is used', () => {
  const s = new Sequencer(score(), 'far');
  const sounding = new Set();
  play(s, 2, sounding);
  s.go('middle');
  const before = s.chord.slice();
  play(s, 5, sounding);
  assert.equal(s.zoneName, 'far');
  assert.deepEqual(s.chord, before);
  play(s, 2, sounding);
  assert.equal(s.zoneName, 'middle');
  assert.ok(s.chord.some((n) => before.includes(n)), `${before} -> ${s.chord}`);
});
test('density adds notes without changing the others', () => {
  const at = (density) => {
    const sc = score();
    sc.zones.near.density = density;
    return play(new Sequencer(sc, 'near'), 32).log.filter((e) => e.on && e.part === 'melody').map((e) => `${e.t.toFixed(2)} ${e.note}`);
  };
  const [few, some, all] = [at(0), at(0.5), at(1)];
  assert.ok(few.length && few.length < some.length && some.length < all.length, `${few.length} ${some.length} ${all.length}`);
  assert.ok(few.every((n) => some.includes(n)) && some.every((n) => all.includes(n)));
});
test('macros are 95% there after their seconds', () => {
  const sc = score();
  sc.zones.far.macros[0] = { value: 0, seconds: 1 };
  sc.zones.near.macros[0] = { value: 1, seconds: 4 };
  const s = new Sequencer(sc, 'far');
  s.go('near');
  play(s, 4);
  assert.ok(Math.abs(s.macros[0] - 0.95) < 0.01, s.macros[0]);
});
test('bad text is refused with a reason', () => {
  assert.throws(() => parseMelody('1 x'), /"x" is not a melody step/);
  const sc = score();
  checkScore(sc);
  sc.zones.far.chords = '1 8';
  assert.throws(() => checkScore(sc), /1 to 7/);
});
