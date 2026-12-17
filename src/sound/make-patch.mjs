// SPDX-License-Identifier: GPL-3.0-only
// Makes the game's copy of the zone music from the patch the owner edits in Shop. Run it again after every edit:
//   node src/sound/make-patch.mjs
// The browser engine has no OSC, so the two OSC modules the zone designer talks to are replaced: the notes come in as MIDI
// and the macros are set directly, both from processor.js. Modules that reach no output are left out, to save processor
// time. Everything else stays exactly as it was saved.
import { readFileSync, writeFileSync } from 'node:fs';

const from = new URL('../../sequencer/patches/zones-three-tracks.json', import.meta.url);
const to = new URL('../../public/sound/patches/zone-music.json', import.meta.url);
const SEQUENCER = 101, MACROS_IN = 102, MACROS = 103; // module ids in the owner's patch

// What each row of the Sequencer module carries. The designer sends pitch as octaves from C4, the same as MIDI to CV gives.
const rows = {
  row1: ['root', 'pitch'], row2: ['root', 'gate'],
  row3: ['chord', 'pitch'], row4: ['chord', 'gate'],
  row5: ['melody', 'pitch'], row6: ['melody', 'gate'], row7: ['melody', 'velocity'],
};
const voices = { // as many as the designer's lanes, except the melody
  root: { voice_count: 1, allocation_mode: 3, legato: 1 },
  chord: { voice_count: 6 },
  melody: { voice_count: 2 }, // the owner's patch has 4; notes are at least 1 s apart and fade within ~5 s, so 2 are enough and save about 4 points of CPU
};

const patch = JSON.parse(readFileSync(from, 'utf8'));
const find = (id, type) => {
  const module = patch.modules.find((m) => m.id === id);
  if (module?.module !== type) throw new Error(`Module ${id} should be ${type} but is ${module?.module ?? 'missing'}`);
};
find(SEQUENCER, 'osc.in');
find(MACROS_IN, 'osc.in');
find(MACROS, 'essentials.macro');

let next = Math.max(...patch.modules.map((m) => m.id)) + 1;
const converters = {};
/** The MIDI to CV module of a part, made the first time something needs it. */
function converter(part) {
  if (converters[part]) return converters[part];
  const input = next++, id = next++;
  patch.modules.push(
    { id: input, module: 'midi.in', version: 1, parameters: {}, config: { endpoint: part } },
    { id, module: 'midi.to_cv', version: 1, parameters: voices[part] },
  );
  patch.connections.push({ kind: 'event', from: { module: input, port: 'midi' }, to: { module: id, port: 'midi' } });
  return (converters[part] = id);
}

for (const cable of [...patch.connections]) {
  if (cable.from.module === SEQUENCER) {
    if (!rows[cable.from.port]) throw new Error(`Nothing known about the Sequencer's ${cable.from.port}`);
    const [part, port] = rows[cable.from.port];
    cable.from = { module: converter(part), port };
  } else if (cable.from.module === MACROS_IN && cable.to.module !== MACROS) {
    if (!/^row[1-8]$/.test(cable.from.port)) throw new Error(`Nothing known about the macros' ${cable.from.port}`);
    cable.from = { module: MACROS, port: cable.from.port.replace('row', 'out') };
  }
}

// Keep what can be heard: walk back from the outputs.
const heard = new Set();
const walk = (id) => {
  if (heard.has(id) || id === SEQUENCER || id === MACROS_IN) return;
  heard.add(id);
  for (const cable of patch.connections) if (cable.to.module === id) walk(cable.from.module);
};
for (const output of patch.outputs) walk(output.module);
const dropped = patch.modules.filter((m) => !heard.has(m.id));
patch.modules = patch.modules.filter((m) => heard.has(m.id));
patch.connections = patch.connections.filter((c) => heard.has(c.from.module) && heard.has(c.to.module));
for (const module of patch.modules) if (module.module.startsWith('osc.')) throw new Error(`Module ${module.id} uses OSC, which the browser engine refuses`);
const labels = Object.entries(patch.ui?.labels ?? {}).filter(([id]) => heard.has(Number(id)));
patch.ui = { labels: Object.fromEntries(labels) };

writeFileSync(to, JSON.stringify(patch, null, 1) + '\n');
console.log(`${patch.modules.length} modules, ${patch.connections.length} cables. Left out: ${dropped.map((m) => `${m.id} ${m.module}`).join(', ')}`);
