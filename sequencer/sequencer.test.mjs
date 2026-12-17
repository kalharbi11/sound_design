// SPDX-License-Identifier: GPL-3.0-only
// node --test sequencer/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sequencer, chordBass, chordName, chordPitches, checkScore, parseChords, parseMelody, voiceChord } from './sequencer.js';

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
    Object.assign(sc.zones.near, { density, melody: '1 5? 3?? 5???' });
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

// --- The options in options.json
const options = JSON.parse(readFileSync(new URL('./options.json', import.meta.url)));
const ideas = options.far.map((o) => o.name).filter((n) => n !== 'Before');
const withIdea = (name) => {
  const sc = score();
  for (const stage of ['far', 'middle', 'near']) Object.assign(sc.zones[stage], options[stage].find((o) => o.name === name));
  checkScore(sc);
  return sc;
};
/** Every pitch class of each chord, the bass too. */
const sets = (zone) => parseChords(zone.chords).map((c) => [...new Set([chordBass(zone, c), ...chordPitches(zone, c)])]);
/** Average tension of the pairs of notes: semitones count most, then tritones, then whole tones. */
const tension = (zone) => {
  const all = sets(zone).map((set) => {
    const pairs = set.flatMap((a, i) => set.slice(i + 1).map((b) => Math.min((a - b + 12) % 12, (b - a + 12) % 12)));
    return pairs.reduce((sum, d) => sum + ({ 1: 3, 6: 2, 2: 0.5 }[d] ?? 0), 0) / pairs.length;
  });
  return all.reduce((a, b) => a + b) / all.length;
};
test('written chords: bass, notes, names and refusals', () => {
  const zone = { key: 'D', scale: 'minor' };
  assert.deepEqual(parseChords('6 b2:5,#11'), [6, { bass: 1, notes: [7, 6] }]);
  assert.equal(chordName(zone, parseChords('b2:5,9,b3')[0]), 'Eb: A E F');
  for (const bad of ['1:', '1:5,5', '1:1,2,3,4,5', '1:x', '8', '1:5:3', ':5', '']) assert.throws(() => parseChords(bad), Error, bad);
});
for (const name of ideas) {
  test(`option "${name}": one to three chords, tenser from far to near, no major chord near`, () => {
    const { far, middle, near } = withIdea(name).zones;
    for (const zone of [far, middle, near]) assert.ok(parseChords(zone.chords).length <= 3);
    const [a, b, c] = [far, middle, near].map(tension);
    assert.ok(a < b && b < c, `${a} ${b} ${c}`);
    assert.ok(parseMelody(far.melody).every((s) => !s.number));
    for (const set of sets(near)) for (const root of set) assert.ok(!(set.includes((root + 4) % 12) && set.includes((root + 7) % 12)), `major on ${root}: ${set}`);
    // Something is shared with the next zone, so it stays one piece.
    for (const [x, y] of [[far, middle], [middle, near]]) assert.ok(sets(x).flat().some((p) => sets(y).flat().includes(p)));
  });
  test(`option "${name}" plays through all zones without stuck notes`, () => {
    const s = new Sequencer(withIdea(name), 'far');
    const sounding = new Set();
    for (const zone of ['middle', 'near', 'middle', 'far', 'near', 'far']) {
      s.go(zone);
      play(s, 9, sounding, [], 0.01);
      assert.equal(s.zoneName, zone, 'the notes follow within 8 seconds');
      play(s, 40, sounding, [], 0.01);
      s.restart();
    }
    for (const e of s.stop()) sounding.delete(e.part + e.note);
    assert.equal(sounding.size, 0);
  });
}
