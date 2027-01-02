# 1. Snapshots and pushes get a lane that never waits

**Status: built. The first two steps are release 4, the third is release 5.** Measured on 2027-01-01.

## The problem

Up to release 3, everything between two phones went down one channel that is complete and in order. When a packet is lost, every snapshot behind it waits until it has been sent again. By then they are old, and the newest was the only one worth having. The guest sees the sea stop, then jump.

A snapshot is also about 2.2 KB, which is two packets, twenty times a second. Half of that is the shadows, written as JSON; a fifth is the fireflies, which mostly have not moved.

## What was measured

Two browsers through a relay that drops packets, 40 ms each way, twelve shadows about, the guest at the helm (`node bench/lossy-link.js`, in `acceptance/`). "Frozen" is the share of the guest's pictures with nothing new to show.

| Packets lost | Release 3 | Release 4 |
|---|---|---|
| none (1 run each) | 0% frozen | 0% |
| 3% (3 runs, then 4) | 10 to 15% | 1 to 2% |
| 6% (2 runs, then 3) | 21 to 24% | 3 to 5% |

A host in a crowd sends 14 KB a second, and sent 36 (`npm run bench`). A slow phone draws as many pictures as before.

On a good link there is no difference to see. The guest's push is answered in about 130 ms at 40 ms each way in both, and its screen adds 80 ms of smoothing. Lanes do not change that; only the third step below does.

These are headless browsers on one laptop, and the lost packets were evenly spread. Real Wi-Fi loses them in bursts. How much real players lose is not known.

## What to do, in this order

1. **Two lanes.** Snapshots and pushes go on a second channel, unordered and never sent again; a number on each lets the other side drop what is older than what it has. Events, commands, saves and `hello` stay on the channel there is now. A changed push is sent three times, since a lost one otherwise waits 400 ms for its repeat.
2. **A snapshot in one packet**, about 1.1 KB, still as JSON. Leave out the parts that have not changed, and the zeros at the end of each shadow. What changes goes three times, and everything goes every tenth time, in two packets. With twelve shadows about, most snapshots are 0.8 to 1.1 KB; in the Warrens, where many lurkers hide, some are just over.
3. **The guest's own hand answers at once.** Lights and shield turn on the guest's screen straight away, and the ship starts to move there before the host has agreed, then eases to where the host says it is. This is what takes away the wait for the host. It is also the hardest, because the guess can be wrong at walls and in currents. Lights and shield first, since they cannot be wrong for long.

The first two are one release and the third is another. With the third, at 40 ms each way, the guest's own ship moves on the guest's screen 22 ms after the thumb. It was 156.

## Looked at and left

- **A game server.** Two trips instead of one for phones in the same room, and something to run and pay for.
- **More snapshots a second.** More to lose on a bad link, nothing gained on a good one.
- **Binary messages.** Smaller again, but one packet is enough and JSON can be read while hunting a fault.

## Still to find out

- **A relay.** Phones that cannot reach each other directly were meant to go through PeerJS's free relays. Both are gone: `eu-0.turn.peerjs.com` and `us-0.turn.peerjs.com` have no address at any name service asked (2027-01-01, `node bench/relay.js`). So two players whose networks keep them apart, which is likeliest with one on mobile data, cannot play together today. The game now tells them. To let them play takes a relay of our own, or a paid one, and something that hands out passwords for it. Not decided.
- How the guess feels next to a wall, in a current and in a fight, on two real phones.
