/* The sea as others see it. hostView() is what the device running the sea draws; snapshot() is what it sends; guestView() turns the last few
   snapshots back into the same shape as hostView(). A new piece of state that guests must see goes in all three. */
import { clamp, lerp, lerpAngle } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { DOOR_GROUPS } from '../content/tuning.js';
import { cloaked } from './combat.js';
import { logLine } from './log.js';
import { podReach, shieldArc } from './stations.js';

// one number on the wire for whichever of these a shadow has; it never has two. Guests draw the maw and the bloom
const gauge = e => e.mawOpen ?? e.bloomR ?? e.crawlT ?? e.chargeT ?? (e.chargesAgain ? 1 : 0);

const slowed = e => e.slow > 0 ? (e.cold ? 2 : 1) : 0;   // 1 by the Flytrap's dew, 2 by Ice

// what the other devices are sent. `line` is the line of a scene being read, `waiting` why the sea is held (see waitingFor)
export function snapshot(st, line, waiting) {
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const s = st.ship;
  return {
    t: 's', sea: st.sea, vi: st.visit ? 1 : undefined, ph: st.phase, ct: r1(st.completeT), it: r1(st.introT), tm: r2(st.time),
    sh: [r1(s.x), r1(s.y), r2(s.a), r1(s.vx), r1(s.vy), r2(s.shieldA), r2(s.lan[0].a), r2(s.lan[1].a), s.light, r2(s.inv), r2(s.mass), r2(s.dash), r2(shieldArc(st)), r2(s.pod ? s.pod.a : 0), r2(s.pod ? s.pod.len : 0), r1(podReach(st)), r1(s.drone ? s.drone.x : 0), r1(s.drone ? s.drone.y : 0), r1(s.drone ? s.drone.z : 0), r2(s.dashCool)],
    rs: s.rests ? s.rests.map(r1) : undefined, gm: st.gems.map(g => g ? [g.k, g.tier, g.mix || 0] : 0), hd: st.hold.slice(), gt: st.gemTaken.map(b => b ? 1 : 0).join(''),
    dp: st.drops.map(d => [d.id, r1(d.x), r1(d.y), d.k]), ck: st.chunks.map(c => [c.id, r1(c.x), r1(c.y), c.hot ? 1 : c.barb ? 2 : 0]), sl: st.slime.map(z => [z.id, r1(z.x), r1(z.y), r1(z.r), r2(z.life / z.life0), z.hot ? 2 : z.lit ? 3 : z.nap ? 1 : 0]),
    wb: st.webs.map(w => [w.id, r1(w.x), r1(w.y), r2(w.life / w.life0)]), tc: st.torches.map(z => [z.id, r1(z.x), r1(z.y), r2(z.life / z.life0)]),
    cr: st.crew.map(c => [c.station, r2(c.travel), c.travel > 0 && c.from !== undefined ? c.from : -1]),
    bl: st.bullets.map(b => [b.id, r1(b.x), r1(b.y), r2(b.a), b.k || '']),
    bb: st.blobs.map(b => [b.id, r1(b.x), r1(b.y), b.ref ? 1 : 0, b.goo ? 1 : 0]),
    en: st.enemies.map(e => [e.id, e.type, r1(e.x), r1(e.y), r2(e.hp / kindOf(e).hp), e.flash > 0 ? 1 : 0, r2(e.mouth || 0), r2(e.t), e.mode || '', r2(e.swallowed || 0), slowed(e), e.burn > 0 ? 1 : 0, r2(e.face || 0), r1(gauge(e)), e.crack > 0 ? 1 : 0, e.exposed > 0 ? 1 : 0, e.barb > 0 ? 1 : 0, e.stuck > 0 ? 1 : 0, r1(e.flare || 0), e.variant || '', r2(e.tele || 0), r2(e.roar || 0), r2(e.heartT || 0), e.lurk ? 1 : 0, r2(e.sink || 0), e.job || '', cloaked(st, e) ? 1 : 0]),
    fl: st.freed.length ? st.freed.map(f => [f.x, f.y, f.out > 0 ? 1 : 0, f.torn ? 1 : 0]) : undefined,
    lh: st.lv.beacons.some(b => b.lighthouse) ? st.lighthouses.map(h => h.out > 0 ? 1 : h.breath > 0 ? 2 : 0).join('') : undefined,   // each lighthouse: under a pall, or guttering
    pl: st.pillars.length ? st.pillars.map(p => [p.x, p.y, r2(p.heat), p.lit ? 1 : 0, p.free ? 1 : 0, p.great, p.warmth, p.asleep ? 1 : 0]) : undefined,
    mk: st.marks.length ? st.marks.map(m => [m.k, r1(m.x), r1(m.y), Math.round((m.a || 0) * 1e3) / 1e3, r1(m.len || 0), r2(m.t / m.T), Math.round((m.sw || 0) * 1e3) / 1e3]) : undefined, sp: st.spring ? r1(st.time - st.spring) : undefined,
    wk: st.woken ? [r1(st.woken.x), r1(st.woken.y), r1(st.woken.at)] : undefined,
    cg: st.cages.map(c => c.open ? -1 : r2(c.hp / 6)), ms: st.moss.map(t => t <= 0 ? 1 : 0),
    ff: st.ff.map(f => [r1(f.x), r1(f.y), f.status]),
    cp: st.cps.map(b => b ? 1 : 0).join(''), bc: st.beacon.map(r2), dr: DOOR_GROUPS.map(g => st.doorOpen[g] ? 1 : 0), dm: st.dim ? 1 : 0,
    no: st.nestOpen ? 1 : 0, bd: st.bossDead ? 1 : 0, ar: st.arena ? [Math.round(st.arena.x), Math.round(st.arena.y), st.arena.r, st.arenaClosed ? 1 : 0] : 0,
    stt: st.phase !== 'play' ? [r1(st.stats.time), st.stats.hurt, st.stats.dark, st.stats.swaps, st.stats.kills, st.stats.dashes] : 0, jl: st.phase === 'end' ? logLine(st.log) : undefined,
    cu: line,
    bi: (() => { const b = st.enemies.find(e => e.type === 'boss'); return b ? [r1(b.cool), r1(b.modeT || 0), b.mode || '', b.variant, b.exposed > 0 ? 1 : 0, b.crack > 0 ? 1 : 0, r2(gauge(b)), r2(b.roar || 0)] : 0; })(),
    sc: st.scene[0] || 0,
    sk: r2(st.shake), ht: r2(st.hurtT), pz: waiting,
  };
}

// the ship in the newest snapshot, in the rules' own shape, and when it came. guestView() blends it with the one before, which is later by a little
export function newestShip(remote) {
  const { t, s } = remote.snaps[remote.snaps.length - 1], h = s.sh;
  return { at: t, ship: { x: h[0], y: h[1], a: h[2], vx: h[3], vy: h[4], shieldA: h[5], lan: [{ a: h[6] }, { a: h[7] }], light: h[8], inv: h[9], mass: h[10], dash: h[11], dashCool: h[19] || 0, rests: s.rs ? s.rs.slice() : undefined } };
}

// `when` is a moment in the host's time, see playoutClock() in ship/app/playout.js. Each of remote.snaps: s, what came; at, when it left, in that time; t, when it came, in this device's
export function guestView(remote, when) {
  const sn = remote.snaps; if (!sn.length || !remote.lv) return null;
  let a = sn[0], b = sn[0];
  for (let i = 0; i < sn.length; i++) { if (sn[i].at <= when) a = sn[i]; if (sn[i].at >= when) { b = sn[i]; break; } b = sn[i]; }
  const u = b.at > a.at ? clamp((when - a.at) / (b.at - a.at), 0, 1) : 1;
  const A = a.s, B = b.s, L = sn[sn.length - 1].s;
  const byId = (arr) => { const m = new Map(); arr.forEach(x => m.set(x[0], x)); return m; };
  const Ab = byId(A.bl), Ae = byId(A.en), Abb = byId(A.bb);
  return {
    lv: remote.lv, talk: L.sc || null, sea: L.sea, visit: !!L.vi, phase: L.ph, completeT: L.ct, introT: L.it, time: lerp(A.tm, B.tm, u), shake: L.sk, hurtT: L.ht, nestOpen: !!L.no, bossDead: !!L.bd, arena: L.ar ? { x: L.ar[0], y: L.ar[1], r: L.ar[2] } : null, arenaClosed: !!(L.ar && L.ar[3]),
    ship: { x: lerp(A.sh[0], B.sh[0], u), y: lerp(A.sh[1], B.sh[1], u), a: lerpAngle(A.sh[2], B.sh[2], u), vx: B.sh[3], vy: B.sh[4], shieldA: lerpAngle(A.sh[5], B.sh[5], u), lan: [lerpAngle(A.sh[6], B.sh[6], u), lerpAngle(A.sh[7], B.sh[7], u)], light: L.sh[8], inv: L.sh[9], mass: L.sh[10], dash: L.sh[11], arc: L.sh[12], podA: L.sh[13], podLen: L.sh[14], reach: L.sh[15], dashCool: L.sh[19] || 0, rests: L.rs, drone: L.sh[18] > 0 ? { x: lerp(A.sh[16] || L.sh[16], L.sh[16], u), y: lerp(A.sh[17] || L.sh[17], L.sh[17], u), z: L.sh[18] } : null },
    gems: (L.gm || []).map(g => g ? { k: g[0], tier: g[1], mix: g[2] || undefined } : null), hold: L.hd || [], gemTaken: [...(L.gt || '')].map(c => c === '1'),
    drops: (L.dp || []).map(d => ({ id: d[0], x: d[1], y: d[2], k: d[3] })), chunks: (L.ck || []).map(c => ({ id: c[0], x: c[1], y: c[2], hot: c[3] === 1, barb: c[3] === 2 })), slime: (L.sl || []).map(z => ({ id: z[0], x: z[1], y: z[2], r: z[3], life: z[4], nap: z[5] === 1, hot: z[5] === 2, lit: z[5] === 3 })),
    webs: (L.wb || []).map(w => ({ id: w[0], x: w[1], y: w[2], life: w[3] })), torches: (L.tc || []).map(z => ({ id: z[0], x: z[1], y: z[2], life: z[3] })),
    crew: L.cr.map(c => ({ station: c[0], travel: c[1], from: c[2] >= 0 ? c[2] : undefined })),
    bullets: B.bl.map(x => { const p = Ab.get(x[0]); return { x: p ? lerp(p[1], x[1], u) : x[1], y: p ? lerp(p[2], x[2], u) : x[2], a: x[3], k: x[4] }; }),
    blobs: B.bb.map(x => { const p = Abb.get(x[0]); return { x: p ? lerp(p[1], x[1], u) : x[1], y: p ? lerp(p[2], x[2], u) : x[2], ref: x[3], goo: x[4] }; }),
    pillars: (L.pl || []).map(p => ({ x: p[0], y: p[1], heat: p[2], lit: !!p[3], free: !!p[4], great: p[5], warmth: p[6], asleep: !!p[7] })), marks: (L.mk || []).map(m => ({ k: m[0], x: m[1], y: m[2], a: m[3], len: m[4], u: m[5], sw: m[6] || 0 })), spring: L.sp || 0,
    cages: (L.cg || []).map(c => ({ open: c < 0, hpf: c < 0 ? 0 : c })), moss: (L.ms || []).map(m => !!m), freed: (L.fl || []).map(f => ({ x: f[0], y: f[1], out: f[2], torn: f[3] })), lighthouses: [...(L.lh || '')].map(c => ({ out: c === '1' ? 1 : 0, breath: c === '2' ? 1 : 0 })),
    enemies: B.en.map(x => { const p = Ae.get(x[0]); return { id: x[0], type: x[1], x: p ? lerp(p[2], x[2], u) : x[2], y: p ? lerp(p[3], x[3], u) : x[3], hpf: x[4], flash: x[5], mouth: x[6], t: x[7], mode: x[8], swallowed: x[9], slow: x[10], burn: x[11], face: x[12], mawOpen: x[13], bloomR: x[13], crack: x[14], exposed: x[15], barb: x[16], stuck: x[17], flare: x[18], variant: x[19] || undefined, tele: x[20] || 0, roar: x[21] || 0, heartT: x[22] || 0, lurk: !!x[23], sink: x[24] || 0, job: x[25] || undefined, cloak: !!x[26], r: kindOf({ type: x[1], variant: x[19] }).r, vx: p ? x[2] - p[2] : 0, vy: p ? x[3] - p[3] : 0 }; }),
    ff: B.ff.map((x, i) => ({ x: A.ff[i] ? lerp(A.ff[i][0], x[0], u) : x[0], y: A.ff[i] ? lerp(A.ff[i][1], x[1], u) : x[1], status: x[2] })),
    cps: [...L.cp].map(c => c === '1'), beacon: L.bc, doorOpen: Object.fromEntries(DOOR_GROUPS.map((g, i) => [g, !!L.dr[i]])), dim: !!L.dm,
    woken: L.wk ? { x: L.wk[0], y: L.wk[1], at: L.wk[2] } : null,
    stats: L.stt ? { time: L.stt[0], hurt: L.stt[1], dark: L.stt[2], swaps: L.stt[3], kills: L.stt[4], dashes: L.stt[5] } : null,
    boss: L.bi ? { cool: L.bi[0], modeT: L.bi[1], mode: L.bi[2], variant: L.bi[3], exposed: !!L.bi[4], crack: !!L.bi[5], roar: L.bi[7] } : null,
  };
}

export function hostView(st) {
  return { lv: st.lv, talk: st.scene[0] || null, sea: st.sea, visit: st.visit, phase: st.phase, completeT: st.completeT, introT: st.introT, time: st.time, shake: st.shake, hurtT: st.hurtT, nestOpen: st.nestOpen, bossDead: st.bossDead, arena: st.arena, arenaClosed: st.arenaClosed,
    ship: { x: st.ship.x, y: st.ship.y, a: st.ship.a, vx: st.ship.vx, vy: st.ship.vy, shieldA: st.ship.shieldA, lan: [st.ship.lan[0].a, st.ship.lan[1].a], light: st.ship.light, inv: st.ship.inv, mass: st.ship.mass, dash: st.ship.dash, dashCool: st.ship.dashCool, rests: st.ship.rests, arc: shieldArc(st), podA: st.ship.pod ? st.ship.pod.a : 0, podLen: st.ship.pod ? st.ship.pod.len : 0, reach: podReach(st), drone: st.ship.drone },
    crew: st.crew, bullets: st.bullets, blobs: st.blobs, gems: st.gems, hold: st.hold, gemTaken: st.gemTaken, drops: st.drops, chunks: st.chunks, slime: st.slime.map(z => ({ id: z.id, x: z.x, y: z.y, r: z.r, life: z.life / z.life0, nap: z.nap, hot: z.hot, lit: z.lit })),
    webs: st.webs.map(w => ({ id: w.id, x: w.x, y: w.y, life: w.life / w.life0 })), torches: st.torches.map(z => ({ id: z.id, x: z.x, y: z.y, life: z.life / z.life0 })),
    enemies: st.enemies.map(e => ({ id: e.id, type: e.type, x: e.x, y: e.y, hpf: e.hp / kindOf(e).hp, flash: e.flash, mouth: e.mouth || 0, t: e.t, mode: e.mode, swallowed: e.swallowed, slow: slowed(e), burn: e.burn > 0, face: e.face, mawOpen: e.mawOpen || 0, bloomR: e.bloomR || 0, crack: e.crack > 0, exposed: e.exposed > 0, barb: e.barb > 0, stuck: e.stuck > 0, flare: e.flare || 0, variant: e.variant, tele: e.tele || 0, roar: e.roar || 0, heartT: e.heartT || 0, lurk: !!e.lurk, sink: e.sink || 0, job: e.job, cloak: cloaked(st, e), r: e.r, vx: e.vx, vy: e.vy })),
    pillars: st.pillars, marks: st.marks.map(m => ({ k: m.k, x: m.x, y: m.y, a: m.a || 0, len: m.len || 0, u: m.t / m.T, sw: m.sw || 0 })), spring: st.spring ? st.time - st.spring : 0,
    cages: st.cages.map(c => ({ open: c.open, hpf: c.hp / 6 })), moss: st.moss.map(t => t <= 0), freed: st.freed, lighthouses: st.lighthouses, woken: st.woken || null,
    ff: st.ff, cps: st.cps, beacon: st.beacon, doorOpen: st.doorOpen, dim: st.dim, stats: st.stats, boss: null };
}
