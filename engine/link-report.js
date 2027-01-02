/* How a link is doing, out of the browser's own counts (getStats). Takes no address out of them: those say where a player is. */
export function readLink(stats) {
  const all = new Map(); stats.forEach(s => all.set(s.id, s)); const pairs = [...all.values()].filter(s => s.type === 'candidate-pair');
  // Chrome names the pair in use on the transport. Others mark it
  const transport = [...all.values()].find(s => s.type === 'transport' && s.selectedCandidatePairId), pair = transport ? all.get(transport.selectedCandidatePairId) : pairs.find(p => p.selected) || pairs.find(p => p.nominated && p.state === 'succeeded');
  if (!pair) return null;
  const relayed = [pair.localCandidateId, pair.remoteCandidateId].some(id => (all.get(id) || {}).candidateType === 'relay');
  return { way: relayed ? 'relay' : 'direct', trip: pair.currentRoundTripTime === undefined ? null : Math.round(pair.currentRoundTripTime * 1000), sent: pair.bytesSent || 0, got: pair.bytesReceived || 0 };
}
