# Architecture

How Lantern Ship works, from the outside in. Words in this page are defined in the [glossary](../GLOSSARY.md). Two Lights, in the root folder, is a separate and smaller game built the same way.

**The one idea:** there is no game server. One device runs the game; every other device sends it input and draws what comes back.

## 1. Purpose

```mermaid
flowchart LR
  CF["Cloudflare Pages"] -->|"static files"| H["host phone"]
  CF -->|"static files"| G["guest phone"]
  P["PeerJS public service"] -.->|"matches the 4-letter code"| H
  P -.->|"matches the 4-letter code"| G
  G -->|"input"| H
  H -->|"snapshots"| G
```

Cloudflare only delivers files. PeerJS only introduces the phones, or relays for them on a strict network. With a TV, the TV takes the host's place and both phones send it input.

| Mode | Runs the sea | Second player |
|---|---|---|
| `solo` | this phone | copilot |
| `host` and `guest` | the host | the guest |
| `tv` and `ctrl` | the TV | second controller, or the copilot |

## 2. Parts

Five layers. Each may use the ones before it and none of the ones after; `npm run lint` refuses anything else.

```mermaid
flowchart LR
  E["engine/<br/>any game"] --> C["ship/content/<br/>what there is"]
  C --> R["ship/rules/<br/>what happens"]
  R --> G["ship/graphics/<br/>what it looks like"]
  G --> A["ship/app/<br/>screens, devices, saves"]
  A --> M["ship/main.js<br/>buttons"]
```

| Layer | Holds | Never |
|---|---|---|
| `engine/` | the canvas, the thumbstick, the connection, voice, sound, music, usage counts | knows what game it is in |
| `ship/content/` | maps, gems, shadows, lines, tunes, numbers to tune | does anything |
| `ship/rules/` | the state of a sea and how it changes, `step()` by `step()` | touches the page, the network or the sound |
| `ship/graphics/` | one picture from one view of the sea, `render()` | changes the sea |
| `ship/app/` | this device's part in it: `frame()`, screens, saves, messages, the TV | decides a rule |

Everything is a native ES module, so there is still no build step. The page lists every module, so that a phone asks for all of them at once; `node acceptance/check-modules.js --write` updates the list.

| To change | Look at |
|---|---|
| a number: speed, size, time | `ship/content/tuning.js` |
| a sea: its map, colours, tune, words, guardian | its folder in `ship/content/seas/`; which seas are out, `ship/content/journey.js` |
| the whole shape of a sea | `plan` in its `map.js`: `layOut()` in `ship/content/journey.js` gives it to `composeWorld()` (a field with caves), `composeGyres()` in `ship/content/gyres.js` (rings of current round an eye), `composeIslands()` in `ship/content/islands.js` (open water with islands in it), `composeMere()` in `ship/content/mere.js` (one round lake and a hall beyond it), `composeRiverMouth()` in `ship/content/rivermouth.js` (a channel up to a lagoon with coves off it), `composeHoneycomb()` in `ship/content/honeycomb.js` (chambers joined by tunnels), `composeClimb()` in `ship/content/climb.js` (stretches one above another, with locks between; the locks work in `ship/rules/climb.js`) or `composePicture()` in `ship/content/picture.js` (caves in the style or the shape of a picture) |
| a cave, a pool or an island | `ship/content/caves.js`, `ship/content/pools.js` and `ship/content/islands.js`, as ASCII art; the plan builds the sea round them |
| the ground a guardian is fought on | `lair` in the sea's `map.js`, drawn in `ship/content/lairs.js`; without one, a clearing with the ring of roots round it |
| what gems and combos do | numbers and words, `ship/content/gems.js`; the rest, `ship/rules/gems.js`; fitting, `fitGem()` |
| what a tap asks for | `ship/content/actions.js`, `ship/rules/actions.js` |
| how a shadow behaves | `ship/rules/minds.js`; a guardian, `ship/rules/guardians.js` and `BOSS_DEF`; the Hollow Mother and her sacs, `ship/rules/hollow-mother.js`; the Siren Mother, her trumpets and their stumps, `ship/rules/siren-mother.js`; the Shell King, his plates, his den and the lamps, `ship/rules/shell-king.js`, and his kin in the sea, `ship/rules/shellback.js`; the Big Dark of the Night Sea, its caged lights and its cloak, `ship/rules/night-dark.js`; the lighthouses of that sea, `ship/rules/lighthouses.js`; the Winter Mother, her cold lamps and her marks, `ship/rules/winter-mother.js` with her numbers in `ship/content/winter.js` |
| a pillar of ice, its warmth and its siege | `ship/rules/pillars.js`, with the numbers and the sieges in `ship/content/pillars.js`; drawn in `ship/graphics/mere.js`; the last Big Dark and the cold things it wears, `ship/rules/last-dark.js` |
| how a shadow looks | `ship/graphics/shadows.js`; the Hollow Mother, her sacs and the moth she wakes as, `ship/graphics/hollow-mother.js`; the Siren Mother, her trumpets, their stumps, her wounds and the ring of her scream, `ship/graphics/siren-mother.js`; the last Big Dark's cold things, `ship/graphics/last-dark.js` |
| what a guest is told | `ship/rules/snapshot.js`: `snapshot()`, `guestView()`, `hostView()` |
| how it gets there | `engine/net.js`: `send()` for what must arrive, `sendNewest()` for what is soon out of date |
| controls | `engine/stick.js`, `myInput()` |
| the small map | what is on it, `drawMini()`; sliding it away, `ship/app/slide-map.js` |
| joining and messages | `engine/net.js`, `onMessage()` |
| how much time a picture stands for | `evenClock()` in `engine/clock.js` |
| the debug log | `engine/log.js` keeps it, `engine/link-report.js` asks the browser about a link, `ship/app/debug-log.js` says what goes in |
| the TV | `ship/app/tv.js`: `tvStart()`, `tvSync()` |
| saves | `saveData()`, `persistSave()` |
| what a device remembers | `keep()` and `readKept()` in `engine/kept.js` |
| what a button asks for | `askOrDo()` in `ship/app/ask.js`: done here, or asked of the device that runs the sea |
| starting a journey or a visit | `setSail()`; what a slot holds, `savedJourney()` |
| releases, and phones that differ | `ship/content/releases.js`, `meet()` |
| what happens between seas | `loadLevel()`, `openCut()`; the scenes are in each sea's `story.js` |

### Decisions apart from the page

Most of `ship/app/` works the page, the link or the sound, and only a browser can test it. The decisions in between are files of their own that need no page, and [acceptance/unit](../acceptance/unit/waiting.test.mjs) tests them in Node.

| File | Decides | Used by |
|---|---|---|
| `ship/app/push.js` | whether a push is safe, still held, or due to be sent | `frame()`, `onMessage()` |
| `ship/app/ahead.js` | where the guest's own ship, light or shield will be | `followSea()` |
| `engine/seats.js` | which place a phone that calls gets | `net.seat()` |
| `ship/app/log-words.js` | what the debug log says | `startLog()` |
| `ship/app/playout.js` | which moment of the host's time the guest's picture shows | `followSea()` |
| `ship/app/parts.js` | which parts of a snapshot are sent, and how the others make it whole | `sendSnapshot()`, `NEWS` |
| `ship/app/waiting.js` | why the sea is held, and what the card says | `frame()`, `tvSync()`, `setPartnerPaused()` |
| `ship/app/gem-words.js` | what a player is told a gem does, or would do | `renderRefit()`, `gemNotice()` |
| `ship/app/effects.js` | what each event sounds and looks like | `handleEvents()` |
| `ship/app/save-data.js` | what a save holds, whether it can be played, how it reads in a list | `persistSave()`, `loadSave()`, the TV's lobby |

A message goes to `onMessage()`. A device that runs the sea looks a request up in `COMMANDS`, or in `TV_COMMANDS` when it is a TV; a guest or a controller looks up what it is told in `NEWS`. A new request is one line in a table.

### A new sea

[new-sea.md](new-sea.md) goes through it.

### A new gem or combo

An entry in `ship/content/gems.js` with what it does at each station, and `says`, the one line that tells the player. If no gem does it yet, an entry in `HELMS`, `LIGHTS` or `SHIELDS` in `ship/rules/gems.js`. Its shot is a line in `SHOTS` in `ship/graphics/ship.js`; without one it is a plain streak. A sea drops the gems in its `gemKinds`, or the usual three.

### A new action

Its name and rest in `ACTIONS` (`ship/content/actions.js`), what it does in `ACTS` (`ship/rules/actions.js`). Then a gem gives it with `action`, or a sea gives it to a station with `actions: { shield: 'brace' }` in its `sea.js`. The button, the ring and the second finger follow by themselves. A sea can also leave stations out, with `stations`.

### A new kind of shadow

One line in `ETYPES` (size, strength, speed and its traits: does it have a shell, can it be swallowed), a mind in `ship/rules/minds.js` with its line in `MINDS`, a drawing in `ship/graphics/shadows.js` with its line in `PORTRAITS`, and something that sends it: a line in `WAVES`, or a `letter` of its own on a map. A guardian is the same with `BOSS_DEF` and `GUARDIAN_MINDS`, and a sea names it as its `guardian`. The rules ask for a trait (`kindOf(e).shell`), not for a shadow by name.

### Another game

[examples/two-dots](../examples/two-dots/main.js) is a whole two-phone game in about 50 lines: content, rules, graphics and app, on nothing but the engine. A test plays it. Copy the folder and grow it the same way. Two Lights is older than the engine and does not use it.

## 3. The domain

What the rules are about. Each word is in the [glossary](../GLOSSARY.md).

```mermaid
flowchart TD
  J["Journey"] -->|"kept as"| V["Save, in one of 3 slots"]
  J -->|"goes through"| S["Seas, one after another"]
  S --> P["Ship"]
  S --> F["Fireflies"]
  S --> E["Shadows, one a guardian"]
  S --> D["Crystals, beacons, doors, caves"]
  S --> N["Nest"]
  C["Crew of 2"] -->|"each at one"| T["Station, 4 of them"]
  P --> T
  T -->|"fitted with"| G["Gems, or a combo"]
  P -->|"carries spares in"| H["Hold"]
  F -->|"all gathered: rises"| B["Guardian"]
  B -->|"gone: opens"| N
  N -->|"leads to the next"| S
```

These hold at every moment, and the rules see to them:

- No two of the crew are at one station (`setStation()`).
- A station has one kind of gem or a combo of two, three gems at most (`fitGem()`).
- Only the device that runs the sea changes it. The others ask.
- A sea that is held, or in a conversation, does not move.

## 4. Flow: one push by the guest at the helm

The guest asks and the host decides. The guest does not wait to see it, though: see [the guest's own hand](#the-guests-own-hand).

```mermaid
sequenceDiagram
  participant T as thumb
  participant G as guest frame()
  participant H as host frame()
  participant S as host step()
  T->>G: myInput() gives x, y, h, d
  G->>H: "in" message, at most every 33 ms
  Note over H: onMessage() cleans it into guestInput
  loop 60 times a second
    H->>S: host input and guestInput
    S->>S: ease ship speed toward the push
  end
  H->>G: snapshot, every 50 ms (100 ms from a TV)
  Note over G: guestView() blends two snapshots, a little behind
  G->>T: render() draws the ship
```

### The guest's own hand

The host's answer is on the guest's screen about a sixth of a second after the thumb moved. So the guest works out for itself where the host will have the ship, the light or the shield it is holding, and draws that (`handAhead()` in `ship/app/ahead.js`).

- **From where:** the newest snapshot. It says which of the guest's pushes the host had heard (`ak`), and from that the guest knows how long a trip there and back takes.
- **How:** it plays its own pushes since then on top, with the host's own functions (`handsAhead()` in `ship/rules/ship.js`). A change to steering changes both.
- **What it leaves out:** whirls, open maws and harm. The next snapshot puts that right, and the picture eases over to it in about a tenth of a second.
- **What it never does:** decide anything. Shots, hits and fireflies are the host's, and come when the host says so. Shadows are still drawn a little behind, so at full speed the guest's ship is some 50 units nearer to them than the host's rules have it.

Only for a guest, and only at a station. A controller's sea is on the TV.

### Two lanes

A link has two lanes, and [decision 1](decisions/0001-two-lanes.md) says why.

| | `net.send()` | `net.sendNewest()` |
|---|---|---|
| carries | `hello`, events, commands, saves, the lobby | snapshots and pushes |
| a lost packet | is sent again, and the rest waits | is gone; the next one is newer |
| so what goes in it | arrives once, in order | must be said again if it matters: a changed push and a changed part of a snapshot are sent three times |

A snapshot carries only the parts that changed, and all of them every tenth time. An event is not part of one: no later event makes up for it. A guest that missed more than three in a row may have missed a change for good, so it asks for everything (`missedAPart()`).

Snapshots leave evenly and come unevenly. Each says when it left, and `playoutClock()` takes the guest's picture through the host's time at an even pace. How far behind is up to the link: as little as would have been enough for 19 of the last 20 snapshots.

## 5. Part: dropping out and coming back

Every link opens with `hello`, which carries the release. If the two differ, `meet()` shows which device to reload and nothing else is listened to.

A lost phone does not end the game, because the state is in the host's memory. A host that reloads loses it: the save remains, but the new game has a new code.

```mermaid
stateDiagram-v2
  [*] --> Playing: onConnected()
  Playing --> Waiting: link closes, onDisconnected()
  Waiting --> Dialing: guest waits 1.2 s
  Dialing --> Playing: same code answers
  Dialing --> Dialing: no such code, retry in 2.5 s
```

When a link opens, the phone that called says `hello` first, and again every second until it is answered (`sayHello()`). The device that runs the sea answers with its own (`greet()`), and a phone begins when it hears that. The order matters: Chrome now and then loses what the side that answered a call sends in the very turn its link opens.

Two phones whose networks will not let them through to each other get no link at all. PeerJS names two relays for that, and on 2027-01-01 neither was there any more (`node bench/relay.js` asks again). The phone that called says so after one call with no answer, and that the same Wi-Fi helps.

A guest makes one call at a time (`dial()`), however often it is asked to: by the matchmaker coming back, by the page coming to the front, by a retry. A call nobody answers in 12 s is hung up and made again.

A link counts as closed when the other side says so, or when it has been silent for a few seconds (`closeWhenLost()`): a flat battery says no goodbye. A link that is up with nothing coming over it is a separate case: the phone is locked, shows another app, has just died, or its network is stuck. Every device says at least a beat twice a second while its page is in front. One not heard from for 2 s is **quiet** (`net.quiet()`): the sea is held and the other player is told, and it sails on with the first word heard. Only Player 2 at a TV is not waited for: the copilot stands in. Before that, a push not repeated for 1.2 s has let go of its station.

A phone that died is back sooner than its dead link is noticed. So a call carries a **pass**, a word the phone made up for this code and keeps (`passFor()`), and `placeFor()` in `engine/seats.js` gives the caller its own place again once the old link has missed two beats. A phone without one gets a free place, or that of a quiet phone if there is none. The pass goes through the matchmaker, and says nothing about the player.

## 6. Part: when it is slow on somebody's phone

Switch **Debug log** on in the menu, or open the game with `?debug` behind its address (`/ship/?debug`, `/ship/tv?debug`) to have it from the title on. The switch is remembered on that device until it is switched off. A small line shows pictures a second and the trip to the other phone, and **Copy log** in the menu gives the last few minutes as text. While a screen is open, a tap on the line does too, for a phone that cannot get aboard. Phones that scan a TV's code get `?debug` from it, and copy the TV's log with their own; a phone that switches its log on starts the TV's too.

To read two logs side by side, line them up on "link opened": each log counts seconds from its own start. Codes and addresses are left out, and nothing is sent anywhere by itself. While it is off nothing is recorded.

## 7. Part: the acceptance tests

Each test builds a world of its own and throws it away. How to run them: [acceptance/README.md](../acceptance/README.md).

```mermaid
flowchart LR
  T["a test"] -->|"starts"| W["server.js"]
  W -->|"game files from the working tree"| B["fresh browsers: host, guest, TV"]
  W -->|"matches codes locally"| B
  B <-->|"input and snapshots, real WebRTC"| B
  T -->|"taps and pushes"| B
  T -->|"reads and arranges the sea through window.__ls"| B
```

The rules need no page, so [acceptance/rules.test.mjs](../acceptance/rules.test.mjs) plays them in plain Node: half an hour of careless sailing in a few seconds. And `npm run same` holds a refactor against the last commit, frame by frame.
