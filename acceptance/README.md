# Acceptance tests

They play Lantern Ship in real browsers: a host and a guest, or a TV and its controllers, joined over real WebRTC. The game itself is served exactly as it is in the working tree, except that PeerJS is pointed at a local matchmaking service.

```bash
npm ci && npx playwright install chromium webkit   # once
npm test                       # everything: units and rules in Node, then the game in browsers
npm run check                  # lint, units and rules: all that needs no browser
npm run test:unit              # one rule or decision at a time, in Node, under a second
npm run test:rules             # the rules alone, a few seconds
npm run same                   # does the working tree play exactly as the last commit does? under a minute
npm run same -- v1.2           # ... or as any commit, tag, branch or folder
npm test -- tv                 # one spec
npm run headed -- tv           # watch it happen
npm run loop                   # again and again until something fails
npm run loop -- --passes 5
npm run bench                  # the benchmarks, alone on a quiet machine, about a minute
```

**Stateless.** Every test has its own server on a free port, its own matchmaking and new browser profiles. Requests to the internet are blocked, and fail the test. Nothing carries over between tests or passes, and `results/` is wiped on each run.

**No sound.** Test browsers get a sound card made of nothing ([silence.js](silence.js)). With real ones, a few hundred tests left the Mac's sound service stuck and every program crackling. So the tests cannot hear whether the music sounds right. Count what is open with `pmset -g assertions | grep -c BuiltInSpeaker`; on a Mac that got stuck, `sudo killall coreaudiod` helps.

**Dice.** Each pass seeds `Math.random` and prints the seed. `ACCEPTANCE_SEED=<seed> npm test` rolls the same dice again. The game still runs on the real clock, so a replay is close but not frame for frame.

**When one fails**, `results/` has a screenshot of every device and a trace: `npx playwright show-trace <trace.zip>`.

| Spec | Covers |
|---|---|
| [solo](specs/solo.spec.js) | controls, combat, gems, pause, going dark, saves |
| [gems](specs/gems.spec.js) | what a player is told a gem does, at sea and while refitting |
| [pair](specs/pair.spec.js) | joining, stations, pausing, conversations, dropping out |
| [tv](specs/tv.spec.js) | lobby, controllers, copilot, dropping out |
| [map](specs/map.spec.js) | sliding the small map away and back |
| [journey](specs/journey.spec.js) | every sea to the next, and the ending |
| [engine](specs/engine.spec.js) | a second, tiny game on the same engine |
| [chaos](specs/chaos.spec.js) | a slow link, a frozen link, a helm that lets go, the matchmaker dying, both phones mashed at random |
| [log](specs/log.spec.js) | the debug log: on, off, what is in it and what must not be |

**Expected failures.** There are none now. A test that calls `test.fail()` shows a known bug. It counts as passing while the bug is there and turns red when the bug is fixed; then delete that line.

## Units

[unit/](unit/ship.test.mjs) tests one function at a time, for what is slow or fiddly to reach by playing: a shot from behind, a save that is not one, a push that stopped coming. They call what a module exports, never its private helpers. `quietSea` in [unit/sea.mjs](unit/sea.mjs) gives a sea with nothing in the water. What a player should see still gets an acceptance test. What they share is in [unit/sea.mjs](unit/sea.mjs): `quietSea`, `calmSea` and `fightSea` to start from, and `run` to let the sea go on.

## Sameness

For refactoring. [same/](same/same.spec.js) plays two versions of the game side by side through 36 scenarios: every sea, guardian, gem and screen, as host, guest, TV and controller. Clock, dice, sound card and connection are puppets, so nothing is left to chance. Every drawing call, sound, message and word on the page is compared in every frame, and the first difference is shown. When behaviour is meant to change, a difference is not a mistake; read it and check it is the one you meant.

It runs about 93% of the game's code. Of 16 small random sabotages it noticed all 16.

## Chaos

The faults come from the harness, not from a tool. Gremlin and its kind break servers, and there is no server here; Toxiproxy handles TCP, and the phones talk over WebRTC, which is UDP. `device.link({ delay, jitter, frozen, lostAtOpen, lose, stuck })` spoils what one device sends (`lostAtOpen` loses what it sends in the turn a link opens, as Chrome now and then does to the side that answered the call; `lose` and `stuck` are the two things a lost packet does to the two lanes), and `world.matchmaker.stop()` takes the matchmaking service away.

## Benchmarks

[bench/game.bench.js](bench/game.bench.js) asks four questions: what a picture costs, whether a slow device still gets a smooth one, how long a guest's push takes to be answered, and how much the host uploads. Each has a budget, and going over it fails. Compare runs from one computer only.

[bench/lossy-link.js](bench/lossy-link.js) plays two browsers over a link that loses packets, and says how often the guest's picture stood still: `node bench/lossy-link.js 3 40` for 3% lost and 40 ms each way. It also says how soon the guest's own ship answers on the guest's own screen. It has no budget yet.

[bench/relay.js](bench/relay.js) asks whether the relays the game relies on are there. It is the one thing here that reaches the internet.

## What they cannot see

- The phones are desktop browsers with a phone's screen size and touch. `android` is Chromium and `iphone` is WebKit, which is close to Safari but is not Safari on an iPhone. The TV is Chromium at 1080p, not a television.
- In the `iphone` project the guest is still Android, because two headless WebKits on one machine cannot connect to each other.
- Sound, heat, haptics, frame rate, and the public PeerJS service and its relay.
- Difficulty. The journey carries the ship from place to place and strikes guardians down by hand.
- Two Lights, the older game.

Those need two phones, a TV and two people.
