/* One button on any device: where the sea runs it is done, and elsewhere it is asked for. */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location ??= { search: '' };
const { device } = await import('../../engine/device.js'), { net } = await import('../../engine/net.js'), { askOrDo } = await import('../../ship/app/ask.js');

// a tap on a gem's station, on a device of one kind: what it sent, and how often it was done here
function tapped(t, mode) { const was = device.mode, sent = []; let done = 0; t.mock.method(net, 'send', m => { sent.push(m); }); device.mode = mode; askOrDo('fit', { k: 'ember', s: 2 }, () => { done++; }); device.mode = was; return { sent, done }; }

for (const mode of ['solo', 'host', 'tv']) test(`what a player asks for on a device that runs the sea (${mode}) is done there, and not sent`, t => assert.deepEqual(tapped(t, mode), { sent: [], done: 1 }));
for (const mode of ['guest', 'ctrl']) test(`what a player asks for on a device that only shows the sea (${mode}) is sent, and not done there`, t => assert.deepEqual(tapped(t, mode), { sent: [{ t: 'cmd', c: 'fit', k: 'ember', s: 2 }], done: 0 }));
