# Glossary: Lantern Ship

The word on the left is the one to use. Some of the code is older than the words; where they differ, the code's name is given. How the pieces fit: [docs/architecture.md](docs/architecture.md).

## Who is playing

**Host**: the phone that started the game. It runs the sea. _Avoid_: server.
**Guest**: the phone that joined with the code. It sends input and draws snapshots. _Avoid_: client.
**TV**: a page opened with `?tv=1`. It runs the sea in the host's place.
**Controller**: a phone that joined a TV. In code: `ctrl`.
**Copilot**: the computer partner, when one person plays. In code: `copilot`. _Avoid_: bot, AI.
**Code**: the four letters that join two devices.
**Crew**: the two players aboard, copilot included. In code: `crew`, 0 for the host or Player 1.
**Seat**: a controller's place at a TV. There are two. In code: `seats`.

## What is kept and what is sent

**Journey**: one crew's way through the seas, from the dock to the end.
**Save**: a journey as it is kept on a device. A device has three **slots** for them.
**Log**: how each sea of a journey went. In code: `log`.
**Link**: the direct connection between two devices, over which they send each other messages. In code: `conn`. _Avoid_: socket.
**Beat**: the word a device says twice a second while its page is in front, so the other knows it is there. In code: `beat()`.
**Quiet**: a device whose link is up but that has not been heard from for 2 s. In code: `net.quiet()`. _Avoid_: away, idle.
**Pass**: what a phone calls itself to one host or TV, so it gets its own place back. In code: `passFor()`.
**Call**: a phone's try at a link to the device that runs the sea. It rings until it is answered, and a phone makes one at a time. In code: `dial()`.
**Snapshot**: the sea as it is at one moment, sent to the devices that do not run it. _Avoid_: frame, update.
**Event**: something that just happened in the rules, for the app to show or sound.
**Held**: the sea stands still because someone is in a menu, reading, refitting or gone. In code: `WAIT` says why. Not the **hold**, where gems are.

## The code

**Debug log**: what a device has been doing lately, in lines of text a player can copy. Only with `?debug` in the address. In code: `makeLog()`. Not a journey's **log**.
**Engine**: what any game can use, in `engine/`. It knows no game.
**Content**, **rules**, **graphics**, **app**: the four layers of Lantern Ship. What there is, what happens, what it looks like, and what this device has to do with it.
**Mind**: what a shadow does with itself. In code: `MINDS`. _Avoid_: AI.
**View**: the sea as `render()` wants it, from `hostView()` or `guestView()`.
**Own hand**: what a guest does at its station, drawn at once and not when the host has answered. In code: `handAhead()`.

**Lane**: one of the two ways a link carries messages. The first is complete and in order; the newest lane never waits for a lost message. In code: `send()`, `sendNewest()`. _Avoid_: channel, except for the browser's own.

**Push**: where a thumb asks a station to go or point. In code: `x`, `y`, `h`, `d`.

## The place

**Journey**: the seas in order, kept in one of three slots. In code: `JOURNEY`, `done` on a save once every sea is crossed.
**Visit**: one sea picked from Choose a sea. It saves nothing. In code: `visit`.
**Kit**: the gems a sea gives to a visit. In code: `kit` in its `sea.js`.
**Release**: what came out together, by number. In code: `RELEASES`, `RELEASE`.
**Sea**: one of the levels. Its **id** (`night-sea`) is what the code, saves and messages call it; its number is only its place in the journey, `seaNumber()`. In code: `sea`, `seaDef()`; the intro card says "World". _Avoid_: level, world.
**Field**: the wide open middle of a sea, laid out by `composeWorld()`.
**Plan**: the whole shape of a sea. A **field** with caves off it (`composeWorld()`), **gyres** round an eye (`composeGyres()`), **islands** in open water (`composeIslands()`), a **mere** (`composeMere()`), a **river mouth** (`composeRiverMouth()`), a **honeycomb** (`composeHoneycomb()`), or a **climb** in stretches (`composeClimb()`). In code: `plan` in a sea's `map.js`, `layOut()`.
**River mouth**: the plan of the Shallows. A **channel** winds up from where the ship starts and opens into a **lagoon**, the round water with the nest in it, where the guardian is fought. Three **coves** open off the lagoon, each through a **neck**, and each round a rock in its middle so the way through it is a loop. In code: `channel`, `lagoon`, `coves` in the sea's `map.js`.
**Standing stone**: a rock alone in open water, to put between the ship and something coming at it.
**Honeycomb**: the Warrens' plan: **chambers** (six-sided rooms) joined by **tunnels**, flown from the top to the bottom. A **comb** is six chambers round a **heart**, the chamber in the middle, which is shut off from above by a door and open from below. In code: `chambers`, `tunnels` in the sea's `map.js`. _Avoid_: cave, which is stitched on to a field; room, which is the Big Dark's.
**Hall**: the round chamber the Shell King is fought in: four **pillars**, three **lamps** (the beacons on its wall) and his **den**, a nook behind a door that the lamps open. In code: the `hall` chamber; `den` in `BOSS_DEF` names the door's letter.
**Gyre**: a ring of current. Undertow has two, the outer one clockwise and the inner one the other way. _Avoid_: ring, which is the guardian's.
**Track**: every cell of a gyre that is equally far out from the middle. A ship the stream carries stays in its track. _Avoid_: lane, which is a link's.
**Shore**, **isle**, **eye**: the rock outside the outer gyre, the rock between the two, and the rock in the middle, with the guardian's lair cut into it and the nest in that. The **eye gate** is the eye's door.
**Throat** and **Spout**: the two currents through the isle. The Throat takes the inside tracks of the outer gyre in; the Spout takes the outside tracks of the inner gyre out.
**Pool**: a small hand-drawn calm water off a gyre's bank. In code: `POOLS`.
**Island**: a small hand-drawn place in the open water of the Night Sea: a lighthouse and what is gathered round it. They stand in a ring round the lair, and the **harbour**, where the ship starts, is the southernmost. In code: `ISLANDS`, `islands` in a sea's `map.js`. _Avoid_: isle, which is Undertow's rock.
**Reef**: a lone rock in open water. In code: `reefs` in a sea's `map.js`.
**Lighthouse**: a lamp on an island of the Night Sea, dark until it is shot. Lit, it is a **light**, as a freed light is; it gives the lantern a light back; a ship that goes dark wakes beside it; and it **shows** the two lighthouses nearest it, with a beam over the water and on the small map. In code: `lighthouse` on a beacon, `lighthouses`, `LIGHTHOUSE_CH`.
**Way**: the open water between a lighthouse and one it shows. In code: `shows`.
**Light**: water where spit dies, a cloak is off and nothing hides: round a freed light, or round a lighthouse that burns. In code: `inLight()`.
**Gutter**: what a lighthouse within the Big Dark's breath does once a ship has stood in its light a while: its flame is torn at for a breath, and then a pall puts it out. In code: `gutters` on the lighthouse, `breath`.
**Mere**: the plan of the Frozen Mere: one round lake, a way in at the south and a way out at the north. In code: `composeMere()`, `plan: 'mere'`.
**Cove**, **Race**, **Sound**, **hall**, **Door**: the parts of the Mere, south to north. The cove is the narrow water the ship starts in; the Race is the current across the middle of the lake; the Sound is the quiet channel out of it; the hall is the round room beyond, where the Winter Mother is; the Door is the nest there.
**Islet**: a small rock standing in the lake.
**Climb**: a sea with one way through it, from the bottom to the top, and no way back. The Heart of the Dark is one. In code: `composeClimb()`, `climb` in its `map.js`.
**Stretch**: one hand-drawn part of a climb, as wide as the sea, with its way in at the bottom and its way out at the top. The Heart has the **Combs** (the Warrens again), the **Race** (Undertow again), the **Dim** (the Night Sea again) and the **Still**, the calm before the crown. In code: `STRETCHES`.
**Lock**: the door between two stretches, right across the climb, with a crystal just above it. It opens when every firefly below it is aboard, and shuts behind the ship, which lights the crystal. It has no beacon. In code: `locksOf()`, `workLocks()`, `beyondLock()`; its event is `lockshut`. _Avoid_: gate, which is the eye's.
**Dusk**: the two locks between which a climb's water is dim. In code: `dusk` in its `map.js`.
**Cave**: a small hand-drawn map stitched on to the field. In code: `CAVES`. _Avoid_: pocket, level.
**Nest**: where a sea ends, and where its guardian rises.
**Ring**: the roots that close round the nest for the fight. In code: `arena`.
**Lair**: ground drawn for one guardian's fight, laid over the middle of a field in place of the clearing round the nest. Its walls stand where the ring would, and roots close only its door. The Night Sea's is a round hall: a **nave** up from the field, a **crossing** in the middle with the nest in it among four **posts**, a **walk** round the outside, and a caged light at the west, the east and the north end, so each can be come at from the crossing and from the walk on either side. Undertow's is cut into the eye and is the Siren Mother's **choir**: a **porch** inside the eye gate, with a crystal; a **neck** up through the ring; the **round**, with her and the nest in the middle of it; and three **stalls** off the round, with a **pillar** in the mouth of each. The Heart's is the **crown**, at the top of its climb: a round water with four stumps of bark in it. In code: `lair` in a sea's `map.js`, `LAIRS`.
**Crystal**: where the ship wakes after going dark, unless a lighthouse was lit since. In code: `checkpoint`, `cps`, and `cp` for where it will wake.
**Beacon** and **door**: shoot the one to open the other. A **timed door** shuts again unless the ship gets through.

**Small map**: what the ship has seen of the sea, in a corner. A player can slide it **away** to the side, and its **tab** brings it back. In code: `mini`, `smallMap`. _Avoid_: minimap.
**Guide**: the gold arrow, and the ringing on the small map, that show the way to a door that just opened or to the next beacon it needs. In code: `guide`.

## The ship

**Station**: Helm, Front light, Back light or Shield. In code: `station` on a crew member, and `STATION` for which is which. (`st` is always the state of the sea.)
**Lights**: the lantern's five points of health. In code: `ship.light`. _Avoid_: health, lives.
**Front light** and **Back light**: the two turrets. In code: `ship.lan`. Say "a light" for a turret only when the sentence leaves no doubt.
**Going dark**: running out of lights.
**Hold**: where gems wait before they are fitted.
**Refit**: the screen for moving gems between stations.

**Gem**: **Stone** (`metal`), **Ember** (`ember`), **Flytrap** (`mire`) or **Ice** (`ice`). Ice makes no combos.
**Tier**: how many gems of a kind a station has, I to III.
**Combo**: two kinds of gem in one station.
**Action**: what a tap asks for at a station: **dash**, **blaze** or **brace**. It comes from the gem there, or from the sea. In code: `ACTIONS` for its name and rest, `ACTS` for what it does.

| | Shield | Helm | Lights |
|---|---|---|---|
| Stone + Flytrap | Bramble (`barnacle`) | Burr (`caltrops`) | Web (`net`) |
| Ember + Flytrap | Pitcher (`gut`) | Phoenix (`phoenix`) | Lure (`flare`) |
| Stone + Ember | Kiln (`forge`) | Comet (`comet`) | Shale (`flak`) |

`barnacle` is also a shadow. Check which one you are looking at.

## What is out there

**Shadow**: anything hostile. In code: `enemies`, `ETYPES`. _Avoid_: enemy, monster, mob.
**Guardian**: the great shadow of a sea. In code: `boss`, `BOSS_DEF`, `isGuardian()`, `guardianOf()`. _Avoid_: boss.
**Limb**: a shadow that stands round a guardian and is part of it, or kept by it. Shoot one off and the guardian changes what it does. In code: `limbs`, `limbsOf()`, and `of` on the limb. _Avoid_: part, which is a piece of a snapshot.
**Sac**: a limb of the Hollow Mother: a sac of the Dark's brood, hung on her. She has three, each with a **job**: spit, wisps or hunters. A sac **swells** before it does its job, and shows what is coming by its outline. A hunter hatched from a sac dives once and then bursts. In code: `sac`, `sacMind()`, `brood` on a hunter of hers.
**Warmth**: how warm the Hollow Mother is. While her wings are **shut** a shot does her no harm and only warms her, and the warmer she is the closer she circles. It is a light held on her: left out of the light as she goes idly round she cools, and a swoop of hers that lands knocks half of it out. Warm through, she **basks**: she comes to the lantern and opens her wings, and for as long as they are open her sacs are **bare** and can be shot off. In code: `mawOpen` on her, `HITS`, `COOLS`, `basks`, `wingsOpen()`.
**Swoop**: what the Hollow Mother does once a sac is gone: she comes round to the **open side**, **rears**, then flies straight at the ship. Met on the shield, or flown into the rock, while she is **dazzled**, she **reels** with her wings open. Not dazzled, the shield only throws her back. One that meets nothing leaves her **spent**, wings open for a moment. One that lands knocks half the warmth out of her. With one sac left, or none, she swoops in **twos**: a second at once after the first, unless the first landed. A lantern down to its last two lights draws her less: she is half as quick to swoop again, and her sacs half as quick to swell. In code: `SWOOP`, `REEL`, `nth`, `LANDED`, `DIM`.
**Open side**: the side of the ship the shield is not turned to, where the Hollow Mother rears. Once she has reared she comes: a helm that turns the ship to her in that second brings the shield round with it, and it meets her whether a hand is on it or not. In code: `OPEN_SIDE`.
**Dazzled**: the Hollow Mother with a light on her in the moment her swoop strikes the shield or the rock. It takes two of the crew at once, one at the shield or the helm and one at a light. In code: `DAZZLE`, `unlit`.
**Hollow**: what is left in the Hollow Mother when her last sac is gone, and where the Dark sits in her. It can be hurt only while her wings are open, and it is burnt out a **share** at a time, three in all: one opening takes one share and no more, and she cries out and shuts her wings. In code: `HOLLOW`, `burnt`, `least`, `hollowBurns()`.
**Woken**: what the Hollow Mother is when the Dark is burnt out of her: a moth, that flies to the nest. In code: `wakes`, `motherWakes()`, `woken`.
**Trumpet**: a limb of the Siren Mother. She has three, each with a **job**: pull, seed or spit. A trumpet **swells**, so the crew can see it coming, and then **sings**, which is when it does its job and can be hurt. Each swells its own way: water closes in on the horn that pulls, the seeds of the pod light one by one, the pipe that spits turns to the ship. When two are left they sing a **duet**: both at once, then both rest. Shut or swelling, a trumpet takes a fiftieth of a shot. A trumpet does its work only on a ship it can see. When one is shot off, the others have back what was taken from them, and its song is gone for good: the mines the pod sowed burst, and so does the spit in the air. A mine is sown where the ship will be in a little over a second, and bursts by itself after ten. In code: `trumpet`, `trumpetMind()`, `shut`.
**Stump**: what a trumpet leaves where it stood when it is shot off. Once her last trumpet is gone the stumps **hum**, and shots **light** a stump that hums as they light a beacon. A lit stump **burns down** and hums again, and the light a humming one was given leaks away as slowly, so all three have to be alight at once. In code: `stump`, the traits `leaves` and `lit`, and `CRY.burns`.
**Scream**: what the Siren Mother has to do when all three stumps are alight: she **draws breath**, and then her maw is open, and as soft as when she reels, for as long as the scream lasts. It goes out from her as a **ring**, the wall of her choir throws it back as an **echo**, and it goes out and comes back once more. A ring hurts the ship it passes and throws it the way the ring is going, unless the shield is turned to meet it: to her as it goes out, away from her as it comes back. Met on the shield it is **thrown back** at her and takes a share of her strength. A ring that has struck the ship is spent on it: nothing hurts that ship until the echo of that ring has gone by. When it is over the stumps are dark again. Nothing else opens her maw once her trumpets are gone. In code: `CRY`, `screamRing()`, `screamLasts()`, `meetsRing()`; the events `gasp`, `cry`, `thrown`, `hush`.
**Brood**: the two hunters the Siren Mother calls up beside her: once as she shuts with one trumpet left, and again whenever a ship has hidden from her for five seconds while she has a trumpet to call with. They go with her last voice: when the last trumpet is shot off they burst, and nobody is counted as having shot them. In code: `callBrood()`, `broodGoes()`, `calledBy`.
**Reel**: what the Siren Mother does when a trumpet falls: her maw hangs open and soft until she has her breath back, or until the crew has taken the share of her strength that trumpet was worth. The Winter Mother reels the same way when a cold lamp falls: her rime is off. The last Big Dark reels the same way when a cold thing is shot off.
**Plate**: a limb of the Shell King: a third of his shell, on his left flank, his right flank or his **brow**. It rides on him, and nothing gets through it. A **loose** plate is the one that can be shot off, from its own side only; he is **bare** where one is gone, and harm done there is kept. In code: the `plate` kind, `loosens`, `job`, and `crack` on the plate that is loose.
**Dazed**: the Shell King lying still after his charge was met with the shield (the longest) or led into a pillar, after he came up under nothing, or after the lamps drove him out of his den. One plate is loose while he is dazed, and a bare side takes five times the harm it takes while he is up. He also **reels**, shaking his head for two seconds, each time a plate comes off. In code: `mode: 'stun'` with `crack`, `mode: 'reel'`.
**Shellback**: a small shadow of the Warrens, the Shell King's kin: a carapace that digs. Out of its sight it goes **under the ground** after the ship and comes up under it; a ship that is gone from there leaves it on its back, cracked, and so does a charge that ends in the bark. In code: the `shellback` kind, `ship/rules/shellback.js`. _Avoid_: carapace, which does neither.
**Turning eye**: the water of her choir late in the fight: it **stirs** when two trumpets are left, and turns in earnest when one is, carrying the ship round her. There is one rule for a pillar of her choir: what sings at the ship has to see it. The trumpet that pulls drags only a ship that trumpet can see; the eye carries, and her scream reaches, only a ship she herself can see. In code: `eyeTurn()`, `turns`, `hears()`.
**Goes under**: how the Siren Mother falls. Her strength gone, she sinks slowly, what is hers bursts one thing after another, the eye comes to rest, and the gem she kept comes aboard. In code: `falls`.
**Caged light**: a limb of the Big Dark in the Night Sea: one of the three lights it took from the lantern, in a cage at one end of its hall. It spits one gout for each it still keeps. In code: `lightcage`, and the trait `cage`. _Avoid_: cage on its own, which holds a firefly.
**Freed light**: a caged light shot open. It burns where its cage stood and lights that end of the hall: in it the Big Dark has no cloak and no bite but its charge, and spit dies. Each one lets the Big Dark be burnt down by a share and no further, and no one **opening** burns more than a part of that share: then it goes under, and has to be opened again. In code: `freed`, `inFreedLight()`, `FREED_R`; `keeps` is how far down the opening it is in will burn it, `OPENINGS` how many a light takes.
**Cloak**: what keeps the Big Dark of the Night Sea, and its shades, from all harm in the dark. It is off in a light, and while the Big Dark reels from a charge met on the shield or ended in the bark; it is on again once one opening has burnt all it can, and after a charge that landed. Cloaked, a shadow is **cloaked**; without it, **bare**. In code: `cloak`, `cloaked()`.
**Shade**: a scrap of the Big Dark's cloak. It hunts as a hunter does, guards the cages of the Night Sea, and goes back into the dark if it loses the ship. It comes up out of the dark as the Big Dark does: for a second it is a shape in the water, which bites nothing and which nothing touches. In code: `shade`, and `guards` in a sea's `map.js`.
**Pall**: what the Big Dark breathes over a freed light to put it out for a while, and what comes over a lighthouse that gutters. While it draws the breath, that light is **torn** at. In code: `PALL`, `out` and `torn` on the light.
**Gather**: what the Big Dark does for a second before it spits: its mouth is alight through the cloak. In code: `gatherT`, and the event `gather`.
**Way in**: where the Big Dark comes up to charge a ship in a freed light. The first is the crossing's side; after a charge met on the shield it goes **round** by the walk, to the way in the shield is turned farthest from. In code: `way`, `met`, `wayIn()`.
**Spent**: a freed light that has done all it can, because the share it was worth is burnt. The Big Dark then **cowers**: it draws its cloak about it, keeps to the dark, and leaves a ship in that light alone. In code: `spent`.
**Thief**: a magpie the Big Dark lets out of its cloak for a firefly aboard. It hangs in sight for a second on the side the shield is not covering before it comes in. A firefly it brings home the Big Dark **keeps**, and is the stronger for, until it runs. In code: `thief` in `BOSS_DEF`, and the events `thief` and `fed`.
**Cold thing**: a limb of the last Big Dark, which it wears: the **shell**, the **maw** under it and the **bars** under that, each the mark of a guardian already met. Shots strike only the **outermost**, and that is shut until the crew earns it: the shell by meeting a charge with the shield or leaving it to end head first in the bark, the maw by holding the ship near it against its drag, the bars by shooting down both guards. One opening is worth half a cold thing and no more. In code: `cold`, its `job`, `layered` on `limbs`, `coldMind()`, `lastDarkMind()`.
**Bare**: the last Big Dark with nothing on it that shots would strike first: while it reels, and when the last cold thing is gone. In code: `bare`.
**Slip**: what the last Big Dark does when it is held still for a second, against the bark by the shield or by anything else: into the dark, and out of it somewhere else. Not while it reels or a cold thing is open. In code: the trait `slips`.
**Firefly**: gather them all to raise the guardian. In code: `ff`, with a `status` from `FIREFLY`: loose, aboard, stolen or caged. A **heart firefly** is a cave's prize; a **caged firefly** has to be shot free; a **frozen firefly** is in a pillar (caged, with `pillar`).
**Pillar**: a firefly frozen in ice, standing in open water. Shots **wake** it; woken, it **thaws** while the ship is inside its warmth, and cools while it is not; thawed, it gives up its firefly and throws back what is near. In code: `pillars`, `lit`, `heat`, `free`; `P` on a map. _Avoid_: cage, beacon.
**Warmth**: the circle round a woken pillar that the ship has to be inside for it to thaw. In code: `warmth`. _Avoid_: ring, which is the guardian's; radius.
**Siege**: the shadows that come up all round a pillar while it thaws, wave after wave. They get harder in the order the crew wakes pillars. In code: `SIEGES`.
**Hold ground**: keep the ship where it is while something comes at it. The Frozen Mere's one idea.
**Great pillar**: one of the three in the Winter Mother's hall, one to the north and two to the south. It holds light for one of her cold lamps, and loses its thaw fast when left. When one is woken, its lamp is the next to do its job. In code: `great: 1`, `job`, `next`.
**Last pillar**: what the Winter Mother makes of herself when her lamps are gone. In code: `great: 2`.
**Rime**: what keeps the Winter Mother from all harm: while her limbs keep her whole, shots ring off her, and fire and barbs get no further. After a reel it closes over whatever was not taken. In code: `rime` in `BOSS_DEF`, `rimed`.
**Teeth**: the rime coming back for a great pillar that is thawing, once she is down to two lamps: teeth of ice stand in a ring round the pillar, then fly in. One that meets the ship hurts it unless the shield is turned to it or a brace throws it back; each that reaches the pillar takes back some of the thaw. In code: `RIME`, a mark `rime`, a blob with `rime`.
**Door's wind**: the cold from behind the Door, blowing south through the hall in gusts while a pillar thaws, once she is down to one lamp. It carries the ship as a current does. In code: `WIND`, a mark `wind`.
**Post**: where the Winter Mother stands between moves, in the middle of her hall, so that each lamp hangs on the side its pillar is. With a lamp soft she stays there and does not glide.
**Cold lamp**: a limb of the Winter Mother, worn at her side. She has three, each with a **job**: call (skaters), shard (a fan of blobs) or snow (flurries). Nothing hurts one until it is **soft**. In code: `coldlamp`.
**Soft**: a cold lamp whose great pillar has been thawed. It is gold and it can be shot off. Left too long it goes hard again, and its light goes back into its pillar, which is then awake and half thawed. In code: `mode: 'soft'`, `opens`, `softT`.
**Mark**: what is left on the ice before a move of the Winter Mother's lands: a line, rings, a circle of rings, the rays of a fan, a ring of teeth, or streaks of wind. What is drawn is where it comes. In code: `marks`. _Avoid_: telegraph.
**Glide**: a straight run down a line without turning: a skater's, and the Winter Mother's down her mark. _Avoid_: charge, which is the Big Dark's and the Shell King's; crossing, which is a place in the Night Sea.
**Skater**: a shadow of the Frozen Mere that stops, shows a ring, and glides. **Flurry**: one that comes straight at the ship as one of a circle; it is gone when it touches the ship, and a brace shatters it.
**Spring**: what comes when the Winter Mother has thawed: every shadow fades and the Door opens. In code: `spring`.
**Heart**: what the last Big Dark leaves, for the lantern to be carried into and held in while a second hand keeps the heart's breath off. Nothing else of the Dark is left with it, and neither fire nor barbs touch it. Its event is `bossheart`; the heart firefly's is `heart`, and so is a heart that is full. In code: the trait `heart`, `heartMind()`.
**Heart's breath**: what the heart blows at the lantern: five **motes** that **gather** for a second off the side of the hull the shield is not on, and then blow. They ride round with the bow as a shield nobody is turning does, so only a hand at the shield keeps them off. It also carries a ship nobody steers out of the heart. In code: `gust` on the heart, `breathes()`, `HEART`; its events are `gather` and `spit`. _Avoid_: volley, wind (the card's word, not the code's).

## What is adrift

**Bullet**: what a light fires. In code: `bullets`.
**Blob**: what a shadow spits; a shield can stop it or send it back. In code: `blobs`.
**Flint**, **burr** and **hot stone**: what a Stone, Burr or Comet helm drops behind the ship. In code: all three are `chunks`.
**Dew**: the trail of a Flytrap helm. In code: `slime`, as is what a Kiln shield drips.
**Web**: what a Web light leaves; two close together hold what passes between them.
**Torch**: what a Lure light leaves; shadows go to it instead of the ship.

## How people talk

**Aside**: one line of subtitle while the game goes on. In code: `say()`.
**Conversation**: lines that hold the sea still until tapped on. In code: `scene()`, `talk`.
**Scene**: portraits on the dock or at a nest, between seas. In code: `SCENES`, `openCut()`, `cut`; a sea's own are in its `story.js`. The function `scene()` starts a conversation, not a scene.
