# Adding a sea

A sea is a folder in `ship/content/seas/`, a line in the journey and an entry in the releases. The Frozen Mere (`frozen-mere`) was built this way: copy it.

## The sea itself

1. Branch from `main`. Copy `ship/content/seas/frozen-mere/` to a folder named with the new id, in small-words-and-dashes.
2. Fill in its files. `npm run lint` says what is missing, misspelt or out of reach.

   | File | What is in it | What the settings mean |
   |---|---|---|
   | `sea.js` | name, hint, guardian, and what the ship has here | below |
   | `map.js` | the plan, one of `PLANS` in `ship/content/journey.js`, and what is put on it | `ship/content/compose.js` (`field`, the usual one), `ship/content/gyres.js`, `ship/content/islands.js`, `ship/content/mere.js`, `ship/content/rivermouth.js`, `ship/content/honeycomb.js` |
   | `palette.js` | colours | `palFor()` in `ship/graphics/brushes.js` |
   | `tune.js` | music | `ship/content/tunes.js` |
   | `story.js` | lines, when they are said, scenes | `ship/content/script.js` |

3. Add it to the end of `SEAS` in `ship/content/journey.js`.
4. Add a release at the top of `ship/content/releases.js`, with the sea's id in `seas` and what players will notice in `news`.
5. Run `node acceptance/check-modules.js --write`, then add its id and name to `acceptance/specs/journey.spec.js`, which plays it from start to end.

In `sea.js`, all but the first two have a default:

| Setting | What it does | Without it |
|---|---|---|
| `guardian` | who waits at the nest, from `BOSS_DEF` | needed |
| `kit` | the gems a visit starts with, by station | no gems |
| `gemKinds` | the gems shadows drop | Stone, Ember, Flytrap |
| `stations` | the stations the ship has here | all four |
| `actions` | what a tap does at a station whose gem has nothing of its own | nothing |

Once a sea is out, its id and its map stay as they are: saves depend on them.

## Something new in it

Start with a test in `acceptance/unit/`. Each of these is an added entry; nothing that exists has to change.

| New | Its definition | What it does | How it looks and sounds |
|---|---|---|---|
| gem | `GEMS` in `ship/content/gems.js` | `LIGHTS`, `HELMS`, `SHIELDS` in `ship/rules/gems.js`, if no gem does it yet | `SHOTS` in `ship/graphics/ship.js` |
| action | `ACTIONS` in `ship/content/actions.js` | `ACTS` in `ship/rules/actions.js` | the button follows by itself |
| shadow | `ETYPES` and `WAVES` in `ship/content/shadows.js` | `MINDS` in `ship/rules/minds.js` | `PORTRAITS` in `ship/graphics/shadows.js` |
| guardian | `BOSS_DEF` in `ship/content/shadows.js` | `GUARDIAN_MINDS` in `ship/rules/guardians.js`, from a file of its own such as `ship/rules/winter-mother.js` | its `look`, or a portrait under its name in `PORTRAITS` |
| event | sent from the rules | | an entry in `ship/app/effects.js` |

Two kinds of gem with no combo between them do not go in one station, and the player is told so.
If guests have to see something new about a shadow or the ship, it also goes in the three places in `ship/rules/snapshot.js`.

## Trying it, and letting it out

- On your machine: `python3 -m http.server 8765`, then Choose a sea.
- On phones: put the branch on any https address and open it on two of them. Microphones and full screen need https.
- To players: merge to `main`. That publishes it.
