// SPDX-License-Identifier: GPL-3.0-only
// The gallery's sequencer: plays the score in zones.json and moves the macros, following one zone at a time.
// Only logic: no clock, network or browser calls. The designer (designer.mjs) runs it now over OSC; the game can run the
// same file on its audio thread. Call advance() with the seconds that passed, and play the events it returns.

export const PITCHES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
};
const ROOT_LOW = 48; // the root part stays in the octave from here (C3)
const CHORD = { low: 55, high: 76 }; // the chord part stays between these (G3 to E5)
const WRITTEN_ROOT_LOW = 43; // the bass of a written chord stays in the octave from here (G2), under the chord part
const MELODY_LOW = 72; // melody number 1 on the first chord of a C scale (C5), at lead octave 0
const ENTER_STEPS = 16; // a new zone never waits longer than this for the chord to end

const mod = (a, n) => ((a % n) + n) % n;

/** MIDI note of a scale degree counted from 0, which may run past the octave either way. `low` is the octave's C. */
export function degreeNote(zone, degree, low) {
  const scale = SCALES[zone.scale];
  return low + PITCHES.indexOf(zone.key) + scale[mod(degree, 7)] + 12 * Math.floor(degree / 7);
}
/** Pitch classes of a chord: a scale degree (1 to 7, the root first) or a written chord (its notes, without the bass). */
export function chordPitches(zone, degree) {
  if (typeof degree === 'object') return degree.notes.map((n) => mod(PITCHES.indexOf(zone.key) + n, 12));
  return [0, 2, 4, 6].slice(0, zone.chordNotes === 4 ? 4 : 3).map((third) => mod(degreeNote(zone, degree - 1 + third, 0), 12));
}
/** Pitch class of the bass, which the root part plays. */
export function chordBass(zone, degree) {
  return typeof degree === 'object' ? mod(PITCHES.indexOf(zone.key) + degree.bass, 12) : chordPitches(zone, degree)[0];
}
export function chordName(zone, degree) {
  if (typeof degree === 'object') return `${PITCHES[chordBass(zone, degree)]}: ${chordPitches(zone, degree).map((p) => PITCHES[p]).join(' ')}`;
  const [root, ...rest] = chordPitches(zone, degree);
  const shape = rest.map((p) => mod(p - root, 12)).join(' ');
  return PITCHES[root] + ({ '4 7': '', '3 7': 'm', '3 6': 'dim', '4 8': 'aug', '4 7 11': 'maj7', '3 7 10': 'm7', '4 7 10': '7', '3 6 10': 'm7b5' }[shape] ?? '?');
}
/**
 * "1 6 1:5,b9,#11" -> chords. A number from 1 to 7 is the scale's own chord on that degree. A written chord is the bass, ":"
 * and one to four notes, each counted from the key as in a major scale (b3 is the minor third, 9 is the 2 an octave up).
 */
export function parseChords(text) {
  const interval = (word) => {
    const match = /^([b#]?)(\d{1,2})$/.exec(word);
    if (!match || match[2] < 1 || match[2] > 14) throw new Error(`"${word}" is not a chord note. Use 1 to 14, with b or # in front`);
    return mod(SCALES.major[(match[2] - 1) % 7] + { '': 0, b: -1, '#': 1 }[match[1]], 12);
  };
  return text.trim().split(/\s+/).map((word) => {
    if (/^[1-7]$/.test(word)) return Number(word);
    const [bass, list, extra] = word.split(':');
    if (!list || extra !== undefined) throw new Error('Chords are numbers from 1 to 7, or written out like 1:5,9,b3, with spaces between');
    const notes = list.split(',').map(interval);
    if (notes.length > 4 || new Set(notes).size !== notes.length) throw new Error(`"${word}" needs one to four different notes`);
    return { bass: interval(bass), notes };
  });
}
/**
 * "1 . 5? -" -> steps. A number starts a note, counted in scale steps from the chord's root (1 3 5 are in the chord, 8 is
 * the octave); over a written chord, from the key. "-" holds it, "." is silence. Each "?" makes a note more optional: it needs a higher density.
 */
export function parseMelody(text) {
  return text.trim().split(/\s+/).filter(Boolean).map((word) => {
    if (word === '-') return { hold: true };
    if (word === '.') return {};
    const match = /^(\d{1,2})(\?{0,3})$/.exec(word);
    if (!match || match[1] < 1 || match[1] > 15) throw new Error(`"${word}" is not a melody step. Use 1 to 15, "." or "-"`);
    return { number: Number(match[1]), needs: match[2].length / 4 };
  });
}
/** Throws with a plain message when a score can't be played, so a bad edit never reaches the running one. */
export function checkScore(score) {
  const within = (value, min, max, what) => {
    if (!(Number.isFinite(value) && value >= min && value <= max)) throw new Error(`${what} must be from ${min} to ${max}`);
  };
  within(score.tempo, 20, 240, 'Tempo');
  if (!Array.isArray(score.macros) || score.macros.length !== 8) throw new Error('There are always 8 macros');
  if (!Object.keys(score.zones ?? {}).length) throw new Error('At least one zone is needed');
  for (const [name, zone] of Object.entries(score.zones)) {
    if (!PITCHES.includes(zone.key)) throw new Error(`${name}: unknown key ${zone.key}`);
    if (!SCALES[zone.scale]) throw new Error(`${name}: unknown scale ${zone.scale}`);
    parseChords(zone.chords);
    parseMelody(zone.melody);
    if (!Number.isInteger(zone.leadOctave ?? 0)) throw new Error('Lead octave must be a whole number');
    within(zone.leadOctave ?? 0, -2, 1, 'Lead octave');
    if (!Number.isInteger(zone.stepsPerChord)) throw new Error('Steps per chord must be a whole number');
    within(zone.stepsPerChord, 1, 128, 'Steps per chord');
    within(zone.density, 0, 1, 'Density');
    if (zone.macros?.length !== 8) throw new Error(`${name}: 8 macro settings are needed`);
    for (const macro of zone.macros) { within(macro.value, 0, 1, 'A macro'); within(macro.seconds, 0, 120, 'Seconds'); }
  }
}

/**
 * Put the chord's pitch classes on notes as close as possible to the ones sounding, so shared notes don't move.
 * `rub` lets semitones sit next to each other, for chords that were written with them.
 */
export function voiceChord(pitches, sounding, rub = false) {
  const middle = (CHORD.low + CHORD.high) / 2;
  let best, least = Infinity;
  const place = (left, notes) => {
    if (!left.length) {
      const sorted = [...notes].sort((a, b) => a - b);
      let cost = 0;
      if (sounding.length) sorted.forEach((note, i) => { cost += Math.abs(note - (sounding[i] ?? sounding.at(-1))); });
      else cost = sorted.at(-1) - sorted[0];
      cost -= 7 * sorted.filter((note) => sounding.includes(note)).length;
      if (!rub) for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] < 2) cost += 3; // avoid rubbing semitones
      cost += Math.abs(sorted.reduce((a, b) => a + b, 0) / sorted.length - middle) * 0.2; // and drifting to an edge
      if (cost < least) { least = cost; best = sorted; }
      return;
    }
    for (let note = CHORD.low; note <= CHORD.high; note++) if (note % 12 === left[0]) place(left.slice(1), [...notes, note]);
  };
  place(pitches, []);
  return best;
}

export class Sequencer {
  /** `score` is read live: change it (after checkScore) and the next step or chord uses it. */
  constructor(score, zone = Object.keys(score.zones)[0]) {
    this.score = score;
    this.zoneName = zone; // the zone whose notes are playing
    this.target = zone; // the zone the visitor is in
    this.wait = 0; // seconds until the next step
    this.step = -1; // steps since the zone began
    this.chordAt = -1; // index in the zone's chords
    this.chordStep = 0; // steps left in this chord
    this.pitches = [];
    this.bass = null;
    this.chord = []; // sounding chord notes
    this.root = null;
    this.tune = null;
    this.macros = this.score.zones[zone].macros.map((m) => m.value);
    this.quick = new Map(); // macros being set by hand: index -> seconds
  }
  get zone() { return this.score.zones[this.zoneName]; }
  get stepSeconds() { return 60 / this.score.tempo / 2; } // two steps to a beat

  /**
   * Go to a zone. The macros and the density start moving at once; the notes change at the next chord (or after 16 steps,
   * so long chords don't keep a visitor waiting), starting on the
   * chord of the new zone that shares most notes with the old one. `now` changes the notes at the next step instead.
   */
  go(zone, now = false) {
    if (!this.score.zones[zone]) return false;
    this.target = zone;
    this.quick.clear();
    if (now && zone !== this.zoneName) this.chordStep = 0;
    return true;
  }
  /** Start the zone's chords and melody from the beginning at the next step, to hear a change at once. */
  restart() { this.chordStep = 0; this.chordAt = -1; this.step = -1; }
  /** Move one macro quickly, for setting it by ear. */
  touch(index) { this.quick.set(index, 0.1); }

  /**
   * Let `seconds` pass. Returns the notes due: { part: 'root' | 'chord' | 'melody', on, note, velocity }.
   * The root overlaps (on before off) so a mono voice slides into the next note without a gap.
   */
  advance(seconds) {
    const events = [];
    const target = this.score.zones[this.target];
    this.macros.forEach((at, i) => {
      // 95% of the way in `seconds`: the same curve as `glide` in the game's sound.turn().
      const { value, seconds: time } = target.macros[i];
      const glide = this.quick.get(i) ?? time;
      const next = glide ? at + (value - at) * (1 - Math.exp((-3 * seconds) / glide)) : value;
      this.macros[i] = Math.abs(value - next) < 1e-4 ? value : next;
    });
    this.wait -= seconds;
    while (this.wait <= 1e-9) {
      this.wait += this.stepSeconds;
      this.#step(events);
    }
    return events;
  }
  /** Ends every note. Returns the events for it. */
  stop() {
    const events = this.chord.map((note) => ({ part: 'chord', on: false, note }));
    if (this.root !== null) events.push({ part: 'root', on: false, note: this.root });
    if (this.tune !== null) events.push({ part: 'melody', on: false, note: this.tune });
    this.chord = [];
    this.root = this.tune = null;
    return events;
  }

  #step(events) {
    this.step++;
    if (--this.chordStep < 0) this.chordStep = 0;
    if (this.target !== this.zoneName && this.step % ENTER_STEPS === 0) this.chordStep = 0;
    if (this.chordStep === 0) this.#nextChord(events);
    const zone = this.zone;
    const melody = zone.parts.melody ? parseMelody(zone.melody) : [];
    const now = melody[this.step % melody.length] ?? {};
    if (now.hold) return;
    if (this.tune !== null) events.push({ part: 'melody', on: false, note: this.tune });
    this.tune = null;
    // The density is the zone's the visitor is in, so it reacts before the chord changes.
    if (!now.number || this.score.zones[this.target].density < now.needs) return;
    const chord = parseChords(zone.chords)[this.chordAt] ?? 1;
    const degree = typeof chord === 'object' ? 1 : chord;
    this.tune = degreeNote(zone, (degree > 4 ? degree - 8 : degree - 1) + now.number - 1, MELODY_LOW + 12 * (zone.leadOctave ?? 0));
    events.push({ part: 'melody', on: true, note: this.tune, velocity: 0.9 - 0.4 * now.needs });
  }
  #nextChord(events) {
    const entering = this.target !== this.zoneName;
    if (entering) { this.zoneName = this.target; this.step = 0; }
    const zone = this.zone;
    const chords = parseChords(zone.chords);
    if (entering) {
      // Shared notes make the bridge. The very same chord would sound as if nothing happened, so it comes last.
      const shared = chords.map((degree) => {
        const count = chordPitches(zone, degree).filter((p) => this.pitches.includes(p)).length;
        return count === this.pitches.length && chordBass(zone, degree) === this.bass ? -1 : count;
      });
      this.chordAt = shared.indexOf(Math.max(...shared));
    } else this.chordAt = (this.chordAt + 1) % chords.length;
    this.chordStep = zone.stepsPerChord;
    const degree = chords[this.chordAt];
    this.pitches = chordPitches(zone, degree);
    this.bass = chordBass(zone, degree);
    const written = typeof degree === 'object';

    const next = zone.parts.chord ? voiceChord(this.pitches, this.chord, written) : [];
    for (const note of this.chord) if (!next.includes(note)) events.push({ part: 'chord', on: false, note });
    for (const note of next) if (!this.chord.includes(note)) events.push({ part: 'chord', on: true, note, velocity: 0.8 });
    this.chord = next;

    const root = zone.parts.root ? (written ? WRITTEN_ROOT_LOW + mod(this.bass - WRITTEN_ROOT_LOW, 12) : ROOT_LOW + this.bass) : null;
    if (root === this.root) return;
    if (root !== null) events.push({ part: 'root', on: true, note: root, velocity: 0.8 });
    if (this.root !== null) events.push({ part: 'root', on: false, note: this.root });
    this.root = root;
  }
  /** What is happening, for a display. */
  describe() {
    const chords = parseChords(this.zone.chords);
    const toEntry = this.target === this.zoneName ? Infinity : ENTER_STEPS - mod(this.step, ENTER_STEPS);
    return {
      playing: this.zoneName, target: this.target, chord: this.chordAt, names: chords.map((c) => chordName(this.zone, c)),
      secondsToChord: this.wait + (Math.min(this.chordStep, toEntry) - 1) * this.stepSeconds, macros: this.macros,
      melodyStep: this.step, sounding: { root: this.root, chord: this.chord, melody: this.tune },
    };
  }
}
