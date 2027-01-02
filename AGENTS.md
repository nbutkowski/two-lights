# Two Lights & Lantern Ship: guide for AI agents

Two browser co-op games with no build step and no game server. Lantern Ship (`ship/`) is the active one; Two Lights (the root files) is the finished original.

This file is the only copy. `CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md` are symlinks to it, and Codex reads it by name. Edit `AGENTS.md`.

## Read first

- [GLOSSARY.md](GLOSSARY.md): the names of things. Use them in code, tests, commits and chat.
- [docs/architecture.md](docs/architecture.md): the parts, who runs what, and where to look.
- [acceptance/README.md](acceptance/README.md): how the tests work, and what they cannot see.
- [README.md](README.md): what the games do, for players.

## Commands

```bash
cd acceptance && npm ci        # once
npm run lint                   # mistakes in the code, broken links and stale names in the docs
npm run check                  # lint, units and rules, with no browser: run it after every change
npm test                       # everything, as Android and as iPhone
npm run test:unit              # single functions, in Node, under a second
npm test -- tv -g "copilot"    # one spec, one test
npm run loop -- --passes 5     # again and again, new dice each pass, stops at the first failure
npm run same                   # after a refactor: does it still play exactly as the last commit does?
npm run security               # known holes in the packages, and their signatures
npm run bench                  # frame cost, slow devices, lag, upload; run it alone
python3 -m http.server 8765    # from the repo root, to play: http://localhost:8765/ship/
```

## How to work

1. **Test first.** Write the acceptance test for what a player should see, and watch it fail for the right reason. A bug gets a test that shows it before it gets a fix.
2. **Make it pass** with the smallest change that does.
3. **Tidy while green.** Refactor what you touched, in its own commit, with no change in behaviour: `npm run same` says whether there was one. Leave code you did not need to touch.
4. **Lint and test** before saying it is done. Report what failed or was skipped.

A flaky test is a finding: replay its seed and find the cause. Never add a retry or a longer wait to hide it.

## Rules of the code

- The game has no build and no downloads at run time. The two libraries it uses are in `vendor/`, unchanged.
- `engine/`, `ship/content/`, `ship/rules/`, `ship/graphics/`, `ship/app/`: each may import from the ones before it, never the ones after. Nothing in `engine/` may name a ship, a sea or a gem.
- Rules and content never touch the page. What the player should see or hear goes out as an event, and `handleEvents()` does the rest.
- One function, one job. A decision (what to say, whether to send, what is wrong) goes in a function that takes what it needs and returns the answer; the function that touches the page or the link calls it. In `ship/app/`, a file of such decisions imports no page, and `acceptance/unit/` tests it.
- State that changes and is shared lives in an object (`session`, `device`, `screen`), because an imported `let` cannot be written.
- Only the device that runs the sea calls `step()`. Guests and controllers send input and draw snapshots.
- A new piece of state that guests must see goes in three places: `snapshot()`, `guestView()` and `hostView()`.
- A change to the messages between devices, the rules or the content players share needs a new entry in `ship/content/releases.js`. Devices compare its number first, and two that differ say so and stop. `PEER_PREFIX` and the `hello` message stay as they are, or old and new cannot even say that.
- A change to how one sea is laid out needs a new `layout` in its `map.js`; a change to how all of them are, a new `LAYOUT`. A save made in another layout starts that sea again. Old saves must still load.
- After adding or removing a module, run `node acceptance/check-modules.js --write`. Without the list the first load is three times slower.
- Usage counts stay anonymous: no cookies, no identifiers.

## Names

- Use the glossary's word. If a thing has no word yet, add one there in the same change.
- Functions are verbs (`fitGem`), state is a noun (`doorOpen`), constants are `UPPER_SNAKE`, files are `kebab-case`.
- Say what it is for, not how it is made. Short names are fine in a few lines of maths, not across a function.
- One name for one thing, and one thing for one name.
- A test's name is a sentence about the player.

## Packages

- npm packages belong in `acceptance/` (tests) and `deploy/` (publishing), never in the game.
- Install with `npm ci`. Versions are exact, install scripts are off, and nothing younger than a week gets in (`.npmrc`; that last one needs npm 11.21 or newer).
- To add or update one: `npm install <name>@<version>`, read what changed in the lockfile, then `npm run security`.
- A file in `vendor/` changes only as [vendor/README.md](vendor/README.md) says.

## Git

Commit, push or deploy only when asked. Work on a branch: `main` takes only pull requests whose checks pass ([.github/workflows/ci.yml](.github/workflows/ci.yml)), and every merge to it is published to players at once. Those checks do not play as iPhone: run `npm test -- --project=iphone` before you ask for a merge. Commit messages say what changed for the player, as in `Lantern Ship: skip a conversation`.
