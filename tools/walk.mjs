// Walks through the gallery with the keyboard, as two visitors at once: one into the first room and out again, one as far
// into the frightening corner as it goes. Says where they ended up, and fails if a doorway is blocked or a wall lets one through.
//   node tools/walk.mjs      (needs Playwright, like tools/shots.mjs)
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { DOOR, NICHE, ROOM } from '../src/plan.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const wall = ROOM.width / 2, room = Math.max(...NICHE.at);
let failed = 0;
async function visitor(walk) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => { failed++; console.log('error', e.message); });
  await page.route('**/sound/*.wasm', (route) => route.abort());
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?debug`);
  await page.waitForFunction(() => window.shots, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('enter').click());
  const where = () => page.evaluate(() => { const { x, z, distance, zone } = window.gallery.state; return { x, z, distance, zone }; });
  // Hold a key until the visitor has passed a line, or no longer gets any further
  const hold = async (key, axis, line) => {
    const way = Math.sign(line - (await where())[axis]);
    await page.keyboard.down(key);
    const still = await page.waitForFunction(([a, l, w]) => {
      const s = window.gallery.state, now = performance.now(), last = window.walked;
      if ((s[a] - l) * w >= 0) return 'passed';
      if (!last || Math.abs(s[a] - last.at) > 0.05) window.walked = { at: s[a], since: now };
      else if (now - last.since > 700) return 'stopped';
      return false;
    }, [axis, line, way], { timeout: 20000, polling: 'raf' }).then((h) => h.jsonValue());
    await page.keyboard.up(key);
    await page.evaluate(() => { delete window.walked; });
    await page.waitForTimeout(250); // coming to a stop
    return still;
  };
  const check = async (what, got, wanted) => {
    const { x, z, distance, zone } = await where();
    if (got !== wanted) failed++;
    console.log(got === wanted ? 'ok  ' : 'FAIL', what, `(${x.toFixed(1)}, ${z.toFixed(1)}), ${distance.toFixed(1)} m from the corner, zone ${zone}`);
  };
  await walk(hold, check);
}
try {
  await Promise.all([
    visitor(async (hold, check) => {
      await check('to the first room', await hold('KeyW', 'z', room + 0.4), 'passed');
      await check('through its doorway', await hold('KeyD', 'x', wall + 2.5), 'passed');
      await check('stopped by its back wall', await hold('KeyD', 'x', wall + NICHE.depth), 'stopped');
      await check('out again', await hold('KeyA', 'x', wall - 1.5), 'passed');
      await hold('KeyW', 'z', room - DOOR.width);
      await check('stopped by the wall beside the doorway', await hold('KeyD', 'x', wall), 'stopped');
    }),
    visitor(async (hold, check) => {
      await check('across the hall', await hold('KeyA', 'x', -8), 'passed');
      await check('stopped by the pile or the back wall', await hold('KeyW', 'z', -ROOM.depth / 2), 'stopped');
      await check('stopped by the pile or the left wall', await hold('KeyA', 'x', -wall), 'stopped');
    }),
  ]);
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed ? 1 : 0;
