// Pictures of the gallery from fixed places, and how long each takes to draw. For checking a change to the look.
//   node tools/shots.mjs <out folder> [place ...]      all places if none are named
//   node tools/shots.mjs <out folder> x,y,z,yaw,pitch  any other place (metres and degrees; yaw 0 looks at the back wall, 90 left)
//   --time     also measure how long the graphics card needs per frame (slower; run it with nothing else going on)
//   --phone    a phone's shape
//   --sharp    more pixels, for pictures someone else will look at
//   --wait=N   let N more seconds pass before the first picture (videos, animation)
//   --against=<folder>   how much each picture differs from the one there (0-255: average and largest)
// Needs Playwright: installed here, or PLAYWRIGHT = path to a folder that has it (.../node_modules/playwright).
// It starts its own server on a free port and closes it afterwards. No sound: the engine isn't loaded.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const places = {
  start: { x: 0, z: 15, yaw: 0, pitch: 5 },          // what the visitor sees first
  middle: { x: 0, z: 3, yaw: 20, pitch: 6 },
  ceiling: { x: 0.5, z: 8, yaw: 10, pitch: 38 },
  cables: { x: -1.5, z: 6.5, yaw: 5, pitch: 55 },
  corner: { x: -5, z: -7, yaw: 45, pitch: 4 },       // zone middle, towards the frightening corner
  near: { x: -9, z: -12.3, yaw: 45, pitch: 0 },      // inside zone near
  back: { x: -9, z: -13, yaw: 215, pitch: 5 },       // from the corner back into the hall
  rooms: { x: 4, z: 9, yaw: -75, pitch: 2 },         // along the right wall
  door: { x: 8, z: 0, yaw: -90, pitch: 0 },          // straight at the middle room
  inside: { x: 14.6, z: 0, yaw: -90, pitch: 0 },     // in the middle room
  out: { x: 18.5, z: 1, yaw: 85, pitch: 0 },         // from the middle room into the hall
  floor: { x: -3, z: 4, yaw: 30, pitch: -32 },
  leftwall: { x: -8, z: 5, yaw: 70, pitch: 0 },
};

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const flags = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true]));
const [out, ...named] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!out) throw new Error('Say where the pictures go: node tools/shots.mjs <folder>');
const names = named.length ? named : Object.keys(places);
await mkdir(out, { recursive: true });
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});

const said = new Set();
let broken = false;
const say = (type, text) => {
  if (/ERR_FAILED/.test(text)) return; // the sound we block below
  if (type === 'error') broken = true;
  if (said.has(text) || (broken && type !== 'error')) return; // each problem once
  said.add(text);
  console.log(type, text.slice(0, 1500));
};
async function difference(page, name) {
  const files = [`${out}/${name}.png`, `${flags.against}/${name}.png`];
  if (!files.every(existsSync)) return '';
  const [average, most] = await page.evaluate(async (pictures) => {
    const [a, b] = await Promise.all(pictures.map(async (src) => {
      const image = await createImageBitmap(await (await fetch(src)).blob());
      const g = new OffscreenCanvas(image.width, image.height).getContext('2d');
      g.drawImage(image, 0, 0);
      return g.getImageData(0, 0, image.width, image.height).data;
    }));
    let sum = 0, top = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > top) top = d; }
    return [sum / a.length, top];
  }, await Promise.all(files.map(async (file) => 'data:image/png;base64,' + (await readFile(file)).toString('base64'))));
  return `differs ${average.toFixed(2)}, at most ${most}`;
}
async function visit(list) {
  const page = await browser.newPage({ viewport: flags.phone ? { width: 390, height: 844 } : { width: 1440, height: 810 }, deviceScaleFactor: flags.sharp ? 2 : 1 });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/sound/i.test(m.location().url)) say(m.type(), m.text()); });
  page.on('pageerror', (e) => say('error', e.message));
  await page.route('**/sound/*.wasm', (route) => route.abort());
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?debug`);
  await page.waitForFunction(() => window.shots, null, { timeout: 60000 });
  await page.evaluate(() => {
    document.getElementById('enter').click();
    document.head.insertAdjacentHTML('beforeend', '<style>#debug, #help, #hint, #intro { display: none !important }</style>');
  });
  const frames = (n) => page.evaluate((count) => new Promise((done) => {
    const next = () => (count-- > 0 ? requestAnimationFrame(next) : done());
    next();
  }), n);
  await page.waitForLoadState('networkidle'); // pictures, models and textures have arrived
  await frames(20);
  if (broken) return;
  if (flags.wait) await page.waitForTimeout(flags.wait * 1000);
  for (const name of list) {
    const [x, y, z, yaw, pitch] = name.split(',').map(Number), file = name.replaceAll(',', '_');
    await page.evaluate((p) => window.shots.look(p), places[name] ?? { x, y, z, yaw, pitch });
    await frames(3);
    const ms = flags.time && await page.evaluate(() => window.shots.time());
    const info = await page.evaluate(() => window.shots.info);
    const picture = await page.evaluate(() => window.shots.picture()); // much quicker than a screenshot of the page
    await writeFile(`${out}/${file}.png`, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(name.padEnd(10), ms ? `${ms.toFixed(2)} ms` : '', `${info.draws} draws`, `${(info.triangles / 1000).toFixed(0)}k triangles`, flags.against ? await difference(page, file) : '');
  }
}
try {
  // Two pages share the work, unless the graphics card is being timed: then only one may use it
  const half = Math.ceil(names.length / 2);
  await Promise.all((flags.time || names.length < 4 ? [names] : [names.slice(0, half), names.slice(half)]).map(visit));
  if (broken) throw new Error('The page has errors.');
} finally {
  await browser.close();
  await server.close();
}
