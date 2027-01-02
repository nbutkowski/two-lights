/* The docs promise that links lead somewhere and that code they name exists. This holds them to it. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), at = f => path.join(ROOT, f);
const DOCS = ['README.md', 'AGENTS.md', 'GLOSSARY.md', 'acceptance/README.md', 'vendor/README.md', ...fs.readdirSync(at('docs'), { recursive: true }).filter(f => f.endsWith('.md')).map(f => path.join('docs', f))];
const LINKS = ['CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md'];
const code = ['engine', 'ship'].flatMap(d => fs.readdirSync(at(d), { recursive: true }).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(at(path.join(d, f)), 'utf8'))).join('\n');
const wrong = [];

for (const doc of DOCS) {
  const text = fs.readFileSync(at(doc), 'utf8');
  for (const [, to] of text.matchAll(/\]\(([^)#\s]+)[^)]*\)/g)) if (!/^[a-z]+:/.test(to) && !fs.existsSync(path.resolve(path.dirname(at(doc)), to))) wrong.push(`${doc}: nothing at ${to}`);
  for (const [, name] of text.matchAll(/(?<![.\w])([A-Za-z]\w*)\(\)/g)) if (!new RegExp(`(function |const |let |^ *(async )?)${name}( = |\\()`, 'm').test(code)) wrong.push(`${doc}: no function ${name}() in engine/ or ship/`);
  // a path in backticks, such as `ship/rules/step.js`, must be there too
  for (const [, f] of text.matchAll(/`((?:engine|ship|acceptance|examples|vendor|deploy|docs)\/[\w./-]*)`/g)) if (!fs.existsSync(at(f))) wrong.push(`${doc}: nothing at ${f}`);
}
for (const l of LINKS) if (!fs.lstatSync(at(l), { throwIfNoEntry: false })?.isSymbolicLink() || fs.realpathSync(at(l)) !== at('AGENTS.md')) wrong.push(`${l} should be a symlink to AGENTS.md`);

if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); }
console.log('docs ok');
