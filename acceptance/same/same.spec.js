/* Did a refactor change anything? Two versions of the game play the same scenarios on puppets, and every frame of one is held against the other.
   npm run same              the working tree against the last commit
   npm run same -- v1.2      against any commit, tag or branch (or a folder)
   SAME_BUT=page npm run same    all but what is meant to differ, after adding a button */
const { test, expect, devices } = require('@playwright/test');
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const puppet = require('./puppet'), scenarios = require('./scenarios');

const ROOT = path.resolve(__dirname, '../..'), AGAINST = process.env.SAME_AS || 'HEAD', COVER = process.env.SAME_COVERAGE, CHANNELS = ['canvas', 'sound', 'messages', 'state', 'page'];
const BUT = (process.env.SAME_BUT || '').split(',').map(c => CHANNELS.indexOf(c)).filter(c => c >= 0);   // what is meant to differ: SAME_BUT=page after adding a button
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
let before;
test.beforeAll(() => {
  if (fs.existsSync(path.join(AGAINST, 'ship'))) { before = path.resolve(AGAINST); return; }
  before = fs.mkdtempSync(path.join(os.tmpdir(), 'same-')); fs.writeFileSync(path.join(before, 't.tar'), execFileSync('git', ['archive', AGAINST], { cwd: ROOT, maxBuffer: 1e9 })); execFileSync('tar', ['xf', 't.tar'], { cwd: before });
});
test.afterAll(() => { if (before && before.startsWith(os.tmpdir())) fs.rmSync(before, { recursive: true }); });

async function perform(browser, root, sc, given, watchFrame = -1) {
  const ctx = await browser.newContext(devices['Pixel 7']), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message));
  await page.route('**/*', r => { let f = path.join(root, new URL(r.request().url()).pathname); if (f.endsWith(path.sep)) f += 'index.html'; return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] }) : r.fulfill({ status: 404 }); });
  await page.addInitScript(puppet); await page.addInitScript(s => { if (s) localStorage.setItem('ls-save-v2-0', JSON.stringify(s)); }, sc.saved);
  if (COVER) await page.coverage.startJSCoverage();
  await page.goto('http://game.test/ship/' + sc.address);
  const out = await page.evaluate(async ([body, heard, frame]) => { puppet.watch.frame = frame; let failed = ''; try { await new Function('given', `return (async () => { ${body} })()`)(heard); } catch (e) { failed = e.stack; } return { frames: puppet.frames, outbox: puppet.outbox, log: puppet.watch.log, failed }; }, [sc.run, given, watchFrame]);
  if (COVER && root === ROOT && watchFrame < 0) fs.writeFileSync(path.join(COVER, sc.name.replace(/\W+/g, '-') + '.json'), JSON.stringify((await page.coverage.stopJSCoverage()).map(e => ({ url: e.url, functions: e.functions }))));
  await ctx.close(); return { ...out, errors };
}

for (const sc of scenarios) test(sc.name, async ({ browser }) => {
  test.setTimeout(240_000);
  let given = null; if (sc.hears) { const from = await perform(browser, before, scenarios.find(s => s.name === sc.hears)); given = from.outbox; expect(given.length).toBeGreaterThan(100); }
  const [was, is] = await Promise.all([perform(browser, before, sc, given), perform(browser, ROOT, sc, given)]);
  expect(was.failed, 'the scenario itself broke').toBe('');
  for (const r of [was, is]) for (const fr of r.frames) BUT.forEach(c => { fr[c] = 0; });
  const n = Math.max(was.frames.length, is.frames.length); let f = 0; while (f < n && String(was.frames[f]) === String(is.frames[f])) f++;
  if (f < n || is.failed) {
    const [w, i] = await Promise.all([perform(browser, before, sc, given, f), perform(browser, ROOT, sc, given, f)]); let k = 0; while (k < w.log.length && w.log[k] === i.log[k]) k++;
    const near = (a, b) => { let c = 0; while (c < a.length && a[c] === b[c]) c++; return a.slice(Math.max(0, c - 60), c + 160); }, A = w.log[k] || '(nothing)', B = i.log[k] || '(nothing)';
    throw new Error(`differs at frame ${f} of ${n}: ${CHANNELS.filter((_, c) => (was.frames[f] || [])[c] !== (is.frames[f] || [])[c])}\n  before: ${near(A, B)}\n  after:  ${near(B, A)}\n${is.failed}\n${is.errors.join('\n')}`);
  }
  expect(is.errors).toEqual(was.errors); console.log(`SAME ${sc.name}: ${n} frames`);
});
