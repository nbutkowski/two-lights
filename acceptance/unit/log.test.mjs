import test from 'node:test';
import assert from 'node:assert/strict';
import { readLink } from '../../engine/link-report.js';
import { makeLog } from '../../engine/log.js';
import { linkWords, whatChanged } from '../../ship/app/log-words.js';
import { playoutClock } from '../../ship/app/playout.js';

test('the log keeps the newest lines, in order, each with its time', () => {
  let t = 1000; const log = makeLog({ keep: 3, now: () => t }); assert.equal(log.text(), '');
  for (const w of ['a', 'b', 'c', 'd', 'e']) { t += 500; log.note(w); } assert.equal(log.text(), '    1.5  c\n    2.0  d\n    2.5  e');
});

test('what must not be read by others never gets into the log', () => {
  const log = makeLog({ now: () => 0, hide: s => s.replaceAll('ABCD', '····') }); log.note('trouble', 'no ABCD here'); assert.doesNotMatch(log.text(), /ABCD/);
});

test('pictures are added up between one look and the next', () => {
  let t = 0; const log = makeLog({ now: () => t }); for (let i = 0; i < 30; i++) log.picture(i === 9 ? 80 : 16, 4); t = 500;
  assert.deepEqual(log.tally(), { fps: 60, slowest: 80, work: 4 }); t = 1500; assert.deepEqual(log.tally(), { fps: 0, slowest: 0, work: 0 });
});

const counts = (local, more, transport) => [{ id: 'p', type: 'candidate-pair', localCandidateId: 'l', remoteCandidateId: 'r', currentRoundTripTime: .0421, bytesSent: 10, bytesReceived: 20, ...more }, { id: 'l', type: 'local-candidate', candidateType: local, address: '192.168.1.7' }, { id: 'r', type: 'remote-candidate', candidateType: 'host', address: '10.0.0.3' }, ...(transport ? [{ id: 't', type: 'transport', selectedCandidatePairId: 'p' }] : [])];
test('a link’s report says how long the trip is and whether a relay is in between, and no address', () => {
  assert.deepEqual(readLink(counts('host', {}, true)), { way: 'direct', trip: 42, sent: 10, got: 20 });
  assert.equal(readLink(counts('relay', { nominated: true, state: 'succeeded' })).way, 'relay'); assert.equal(readLink(counts('host', { selected: true })).way, 'direct'); assert.equal(readLink(counts('host', {})), null);
});

test('the log’s words', () => {
  assert.deepEqual(whatChanged({}, { sea: '', quiet: '', mode: 'host' }), ['mode: host']); assert.deepEqual(whatChanged({ quiet: '1', sea: 'a' }, { quiet: '', sea: 'a' }), ['quiet: no']);
  assert.equal(linkWords({ way: 'direct', trip: 24, sent: 20480, got: 0, was: { sent: 0, got: 0 }, since: 2000 }), 'direct, there and back 24 ms, up 10.0 down 0.0 KB/s'); assert.match(linkWords({ way: 'relay', trip: null, sent: 0, got: 0 }), /relay, there and back \? ms$/);
});

test('the clock says how far behind the newest snapshot the picture is', () => { const c = playoutClock(); assert.equal(c.behind(0), 0); c.came(1000, 5000); c.came(1050, 5050); c.when(5060); assert.ok(c.behind(5060) >= 0 && c.behind(5060) <= 60); });
