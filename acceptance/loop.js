/* Run the acceptance tests again and again, each pass from nothing and with new dice, until one fails.
   npm run loop                      until a failure or Ctrl-C
   npm run loop -- --passes 5        five passes
   npm run loop -- --passes 5 tv     anything else is handed to Playwright (a spec, -g "words", --project=iphone) */
const { spawnSync } = require('child_process');
const args = process.argv.slice(2), at = args.indexOf('--passes');
const passes = at < 0 ? Infinity : Number(args.splice(at, 2)[1]);
if (!(passes > 0)) { console.error('--passes needs a number above 0'); process.exit(2); }

for (let n = 1; n <= passes; n++) {
  const seed = String(Math.floor(Math.random() * 1e9)), t = Date.now();
  console.log(`\n=== pass ${n}${passes < Infinity ? ` of ${passes}` : ''}, seed ${seed}`);
  const r = spawnSync(process.execPath, [require.resolve('@playwright/test/cli'), 'test', ...args], { cwd: __dirname, stdio: 'inherit', env: { ...process.env, ACCEPTANCE_SEED: seed } });
  if (r.signal) process.exit(130);
  if (r.status !== 0) { console.log(`\n=== pass ${n} FAILED. Same dice again:  ACCEPTANCE_SEED=${seed} npm test -- ${args.join(' ')}\n=== traces and screenshots: acceptance/results`); process.exit(r.status || 1); }
  console.log(`=== pass ${n} ok in ${Math.round((Date.now() - t) / 1000)} s`);
}
