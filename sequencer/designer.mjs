// SPDX-License-Identifier: GPL-3.0-only
// The zone designer: plays zones.json into Wirescape Shop over OSC and serves the page that edits it.
// Start: double-click start.cmd, or `node designer.mjs`. Nothing to install. How to use it: README.md.
import { createSocket } from 'node:dgram';
import { createServer } from 'node:http';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { exec } from 'node:child_process';
import { Sequencer, PITCHES, SCALES, checkScore } from './sequencer.js';

const OSC_PORT = Number(process.env.OSC ?? 9050); // the OSC In modules in the patches listen here
const PAGE_PORT = Number(process.env.PORT ?? 5199);
const file = process.env.ZONES ?? new URL('./zones.json', import.meta.url);
const optionsFile = new URL('./options.json', import.meta.url); // the ideas to click through, read again for every page load
const score = JSON.parse(readFileSync(file, 'utf8'));
checkScore(score);
const sequencer = new Sequencer(score);
let playing = true;

// --- Notes to CV lanes -------------------------------------------------------------------------------------------
// Each part is a few lanes of pitch and gate. A new note takes the lane that has been silent longest, so the old note's
// tail rings on under it. The root has one lane and slides.
const lanes = Object.fromEntries(Object.entries({ root: 1, chord: 6, melody: 4 })
  .map(([part, count]) => [part, Array.from({ length: count }, () => ({ note: 60, gate: 0, velocity: 0, used: 0 }))]));
let order = 0;
function playNote({ part, on, note, velocity }) {
  const all = lanes[part];
  if (on) {
    const free = all.filter((lane) => !lane.gate);
    const lane = (free.length ? free : all).reduce((a, b) => (b.used < a.used ? b : a));
    Object.assign(lane, { note, velocity, gate: 1, used: ++order });
  } else {
    const lane = all.find((l) => l.gate && l.note === note);
    if (lane) Object.assign(lane, { gate: 0, used: ++order });
  }
}

// --- OSC ---------------------------------------------------------------------------------------------------------
const socket = createSocket('udp4');
socket.on('error', () => {}); // Shop isn't listening yet: keep going
const text = (s) => { const b = Buffer.alloc((s.length + 4) & ~3); b.write(s, 'ascii'); return b; };
function message(address, value) {
  const number = Buffer.alloc(4);
  number.writeFloatBE(value);
  return Buffer.concat([text(address), text(',f'), number]);
}
/** One bundle, so a pitch never arrives apart from its gate. */
function send(messages) {
  const parts = [text('#bundle'), Buffer.from([0, 0, 0, 0, 0, 0, 0, 1])];
  for (const m of messages) { const size = Buffer.alloc(4); size.writeUInt32BE(m.length); parts.push(size, m); }
  return new Promise((done) => { socket.send(Buffer.concat(parts), OSC_PORT, '127.0.0.1', done); });
}
const noteMessages = () => Object.entries(lanes).flatMap(([part, all]) => all.flatMap((lane, i) => {
  const at = part === 'root' ? '' : '/' + (i + 1);
  return [
    message(`/zones/${part}/pitch${at}`, (lane.note - 60) / 12),
    ...(part === 'melody' ? [message(`/zones/melody/velocity${at}`, lane.velocity)] : []),
    message(`/zones/${part}/gate${at}`, lane.gate),
  ];
}));
const macroMessages = () => sequencer.macros.map((value, i) => message(`/zones/macro/${i + 1}`, value));

// --- Clock -------------------------------------------------------------------------------------------------------
// Windows timers are late by up to 16 ms, so sleep until shortly before a step and then watch the clock.
let last = performance.now();
let sent = 0;
function run() {
  const now = performance.now();
  // After the computer slept, carry on from here: don't rush through everything that was missed.
  const passed = Math.min((now - last) / 1000, 0.25);
  last = now;
  const events = playing ? sequencer.advance(passed) : [];
  events.forEach(playNote);
  // Twice a second everything is sent again, so a patch opened or edited in Shop catches up by itself.
  const all = now - sent > 500;
  if (all) sent = now;
  if (events.length || all) send(noteMessages());
  if (playing || all) send(macroMessages());
}
function tick() {
  const due = sequencer.wait * 1000 - (performance.now() - last);
  if (!playing || due > 35) { run(); setTimeout(tick, 15); return; }
  const watch = () => {
    if (playing && sequencer.wait * 1000 > performance.now() - last) setImmediate(watch);
    else { run(); setTimeout(tick, 15); }
  };
  watch();
}

function silence() { sequencer.stop().forEach(playNote); for (const all of Object.values(lanes)) for (const lane of all) lane.gate = 0; return send(noteMessages()); }
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
  process.on(signal, async () => { save(); await silence(); process.exit(0); }); // closing the window ends the notes
}

// --- Page --------------------------------------------------------------------------------------------------------
let saving;
function save() {
  clearTimeout(saving);
  if (!saving) return;
  saving = null;
  const draft = typeof file === 'string' ? file + '.new' : new URL(file.href + '.new');
  writeFileSync(draft, JSON.stringify(score, null, 2) + '\n');
  renameSync(draft, file); // never leaves half a file
}
const actions = {
  /** Replace the score. A refused one changes nothing. `touched` is a macro being turned in the zone that plays; `restart` plays the
   *  notes from the beginning, for flipping through options. */
  score({ score: next, touched, restart }) {
    checkScore(next);
    Object.assign(score, next);
    if (!score.zones[sequencer.zoneName]) { silence(); sequencer.zoneName = Object.keys(score.zones)[0]; sequencer.chordStep = 0; }
    if (!score.zones[sequencer.target]) sequencer.target = sequencer.zoneName;
    if (Number.isInteger(touched)) sequencer.touch(touched);
    if (restart) sequencer.restart();
    clearTimeout(saving);
    saving = setTimeout(save, 400);
  },
  go({ zone, now }) { if (!sequencer.go(zone, now)) throw new Error('No zone called ' + zone); },
  play({ on }) { playing = !!on; if (!playing) return silence(); last = performance.now(); sequencer.chordStep = 0; sequencer.wait = 0; },
};
const server = createServer(async (request, response) => {
  const reply = (code, type, body) => { response.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); response.end(body); };
  const json = (code, value) => reply(code, 'application/json', JSON.stringify(value));
  // Only this page may talk to the script, not other sites open in the browser.
  const here = `127.0.0.1:${PAGE_PORT}`;
  if (request.headers.host !== here || (request.headers.origin && request.headers.origin !== 'http://' + here)) return json(403, { error: 'Open http://' + here });
  if (request.method === 'GET' && request.url === '/') return reply(200, 'text/html; charset=utf-8', readFileSync(new URL('./designer.html', import.meta.url)));
  if (request.method === 'GET' && request.url === '/score') return json(200, { score, keys: PITCHES, scales: Object.keys(SCALES) });
  if (request.method === 'GET' && request.url === '/options') return reply(200, 'application/json', readFileSync(optionsFile));
  if (request.method === 'GET' && request.url === '/now') return json(200, { on: playing, ...sequencer.describe() });
  const action = request.method === 'POST' && Object.hasOwn(actions, request.url.slice(1)) && actions[request.url.slice(1)];
  if (!action) return json(404, { error: 'Not found' });
  try {
    let body = '';
    for await (const part of request) { body += part; if (body.length > 1e6) throw new Error('Too long'); }
    await action(JSON.parse(body));
    return json(200, { ok: true });
  } catch (error) { return json(400, { error: error.message }); }
});
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `The designer is already running: http://127.0.0.1:${PAGE_PORT}` : error.message);
  process.exit(1);
});
server.listen(PAGE_PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PAGE_PORT}`;
  console.log(`Zone designer: ${url}\nSending to Wirescape Shop on port ${OSC_PORT}. Close this window to stop.`);
  if (process.argv.includes('--open')) exec(process.platform === 'win32' ? `start "" ${url}` : `open ${url}`);
  tick();
});
