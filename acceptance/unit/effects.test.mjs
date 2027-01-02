/* What a player hears and sees of each event. The effects are played here on things that only write down what was asked of them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SILENT, effectsOn } from '../../ship/app/effects.js';
import { BOSS_DEF } from '../../ship/content/shadows.js';

const RULES = new URL('../../ship/rules/', import.meta.url);
// every event the rules send, by reading them: `e: 'name'`, or one of two names
const sent = new Set(fs.readdirSync(RULES).flatMap(f => [...fs.readFileSync(new URL(f, RULES), 'utf8').matchAll(/\{ e: (?:[^,{}']*\? '(\w+)' : )?'(\w+)'/g)].flatMap(m => [m[1], m[2]].filter(Boolean))));

// plays one event, and gives what was asked for, in order: 'audio.crack', 'sparks', 'say The cage is open'
function played(ev) {
  const asked = [], note = (what, args) => { asked.push(['say', 'sayOnce', 'speak', 'title'].includes(what) ? [what, ...args].join(' ') : what); };
  const part = name => new Proxy({}, { get: (_, sound) => (...args) => note(`${name}.${sound}`, args) });
  const on = new Proxy({ audio: part('audio'), music: part('music'), guardianHere: () => 'dark2' }, { get: (known, what) => known[what] || ((...args) => note(what, args)) });
  effectsOn(on)[ev.e](ev); return asked;
}

test('the crew sees or hears something of everything that happens in the rules, and nothing is kept for an event that no longer does', () => {
  const effects = Object.keys(effectsOn({})); assert.ok(sent.size > 100, `only ${sent.size} events were found`);
  assert.deepEqual([...sent].filter(e => !effects.includes(e) && !SILENT.includes(e)), [], 'sent, and nobody notices');
  assert.deepEqual([...effects, ...SILENT].filter(e => !sent.has(e)), [], 'never sent');
});

test('every event is played without a hitch, whatever it is about', () => {
  for (const e of Object.keys(effectsOn({}))) for (const variant of Object.keys(BOSS_DEF)) {
    const asked = played({ e, x: 10, y: 20, fx: 0, fy: 0, tx: 5, ty: 5, k: 'ember', s: 1, n: 1, tier: 1, id: 'hello', m: 'a word', job: 'pull', variant, p: 2, r: 100 });
    assert.ok(asked.length, `nothing came of '${e}'`);
  }
});

test('a guardian that falls is named, each in its own words, and one whose fall ends the sea has music in place of words', () => {
  const falls = variant => played({ e: 'bossdead', variant, x: 0, y: 0 });
  assert.ok(falls('queen').some(a => a.startsWith('say The Hollow Mother is awake'))); assert.ok(falls('winter').some(a => a.startsWith('say The Winter Mother has thawed')));
  for (const variant of ['mother', 'dark2']) { assert.ok(falls(variant).includes('music.stinger')); assert.ok(!falls(variant).some(a => a.startsWith('say '))); }
});

test('a crew that goes dark is told what it costs: nothing in the sea, the fight in a ring, and not the heart once it is open', () => {
  const told = [undefined, 1, 2, 3].map(ring => played({ e: 'dark', ring }).find(a => a.startsWith('say ')));
  assert.match(told[0], /last crystal/); assert.match(told[1], /whole again/); assert.match(told[2], /lights you freed still burn/); assert.match(told[3], /heart is still open/);
});

test('a gem is named as it comes aboard and as it goes overboard, and a combo has a sound of its own', () => {
  assert.ok(played({ e: 'gem', k: 'ember', x: 0, y: 0 }).some(a => a.startsWith('say Ember gem in the hold'))); assert.ok(played({ e: 'drop', k: 'ember' }).some(a => a.startsWith('say Ember gem jettisoned')));
  assert.ok(!played({ e: 'fit', k: 'ember', tier: 1, s: 0, x: 0, y: 0 }).includes('audio.combo')); assert.ok(played({ e: 'fit', k: 'phoenix', tier: 1, s: 0, combo: { ember: 1, mire: 1 }, x: 0, y: 0 }).includes('audio.combo'));
});
