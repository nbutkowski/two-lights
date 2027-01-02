/* The page names every module it will need, so a phone asks for all of them at once and not one layer at a time.
   `npm run lint` checks the list in ship/index.html; `node check-modules.js --write` brings it up to date. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), PAGE = path.join(ROOT, 'ship/index.html'), START = '<!-- every module, so they load together: node acceptance/check-modules.js --write -->', END = '<!-- end of modules -->';
const seen = [];
(function walk(f) { if (seen.includes(f)) return; seen.push(f); for (const [, to] of fs.readFileSync(f, 'utf8').matchAll(/^import .*?'(\..*?)';/gm)) walk(path.resolve(path.dirname(f), to)); })(path.join(ROOT, 'ship/main.js'));
const list = [START, ...seen.map(f => path.relative(path.dirname(PAGE), f)).sort().map(f => `<link rel="modulepreload" href="${f}">`), END].join('\n'), page = fs.readFileSync(PAGE, 'utf8'), old = page.slice(page.indexOf(START), page.indexOf(END) + END.length);
if (!page.includes(START)) throw new Error('ship/index.html has lost its list of modules');
if (process.argv.includes('--write')) fs.writeFileSync(PAGE, page.replace(old, list));
else if (old !== list) { console.error('ship/index.html does not name the modules the game uses. Run: node acceptance/check-modules.js --write'); process.exit(1); }

// a module nobody imports is dead
const lost = ['engine', 'ship'].flatMap(d => fs.readdirSync(path.join(ROOT, d), { recursive: true }).map(f => path.join(ROOT, d, f))).filter(f => f.endsWith('.js') && !seen.includes(f)).map(f => path.relative(ROOT, f));
if (lost.length) { console.error('no one imports ' + lost.join(', ')); process.exit(1); }
console.log(`modules ok (${seen.length})`);
