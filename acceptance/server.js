/* The whole world a test needs, on two free ports: the game's files straight from the working tree, and a matchmaking service of its own. */
const http = require('http'), fs = require('fs'), path = require('path');
const { PeerServer } = require('peer');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg' };

// The game uses PeerJS's public service. Here the same library is pointed at the local one, and needs no STUN or TURN on one machine
const localPeer = port => `
;(() => { const Real = window.Peer, here = { host: '127.0.0.1', port: ${port}, path: '/', secure: false, config: { iceServers: [] } };
  window.Peer = class extends Real { constructor(id, opts) { if (typeof id === 'string') super(id, { ...opts, ...here }); else super({ ...id, ...here }); } };
})();`;

const listen = s => new Promise((ok, no) => { s.once('error', no); s.listen(0, '127.0.0.1', () => ok(s.address().port)); });

// the matchmaking service. It can be killed, open connections and all, and brought back on the same port
function matchmaker() {
  let http, sockets;
  return {
    port: 0,
    start() { return new Promise(ok => { PeerServer({ port: this.port, host: '127.0.0.1', path: '/' }, s => { http = s; this.port = s.address().port; sockets = new Set(); s.on('connection', k => { sockets.add(k); k.on('close', () => sockets.delete(k)); }); ok(); }); }); },
    stop() { return new Promise(ok => { if (!http) return ok(); http.close(() => ok()); sockets.forEach(k => k.destroy()); http = null; }); },
  };
}

async function startWorld() {
  const peers = matchmaker(); await peers.start();
  const files = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x'); let f = path.join(ROOT, decodeURIComponent(url.pathname));
    if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
    if (url.pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(302, { location: url.pathname + '/' + url.search }).end(); return; }
      f = path.join(f, 'index.html');
    }
    if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
    let body = fs.readFileSync(f); if (path.basename(f) === 'peerjs.min.js') body = body + localPeer(peers.port);
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  });
  const port = await listen(files);
  return { url: `http://127.0.0.1:${port}/ship/`, matchmaker: peers, stop: () => Promise.all([peers.stop(), new Promise(ok => { files.close(() => ok()); files.closeAllConnections(); })]) };
}
module.exports = { startWorld };
