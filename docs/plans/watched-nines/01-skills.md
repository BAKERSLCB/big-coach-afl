# 1. Let a player beat a man in his own way

**Watch the outside foot.** A fullback shortens his last stride, sells the outside lane with his shoulders and comes back inside. The marker's weight is still on the wrong foot when the fullback straightens. Cut the clip before the popup. You should already know who won.

## First change · priority 5

Use the actual lateral step, its direction and the beaten defender's existing lock. Show the plant, drop the inside shoulder and drive out over the other knee. A shoulder bump stays compact. For a fend, tuck the ball, extend the spare arm into the first defender's chest and release as the defender falls away. A player escaping after a long wrestle tears himself free more slowly. A failed attempt ends at the wrap. The ball never changes arms just to make space for a flourish.

Start in `src/labs/art/trial/pose.ts` and `collisions.ts`. Keep alignment with the hand, shared contact and fall pictures. [#1420](https://github.com/ch-leon/nrl-sim/issues/1420) covers the existing handling poses. [#1623](https://github.com/ch-leon/nrl-sim/issues/1623) covers the rarer variants.

## Expand the repertoire

| Situation | Tell the viewer to look for | What must be true first |
|---|---|---|
| Speedster in space | Goose step, sudden acceleration or sweeping swerve past the fullback | Real change of pace or line, enough turf before contact |
| Forward in traffic | Spinning free, late offload with an arm trapped or change of line back inside | Actual escape or legal release to a real target |
| Half with options | Extended show, no-look inside ball, cut-out spiral or flick to the winger | Dummy metadata or actual pass origin, direction and recipient |
| Hooker at a messy ruck | Glance down the short side, crouch, dart | The hooker keeps the ball and the sim opens the lane |
| Little kick over the line | Chip, chase and racing the bounce | Kick type, regather and offside rules approved in the engine |

Give players recognisable habits by choosing between compatible versions using stable identity, position and traits. A style cannot earn an extra broken tackle. New paths, kicks and success rates each need a separate rules proposal.

**Done when** a viewer can distinguish a step, a bump, a fend and a late escape without reading text. Compare the same sequence in each direction, at ×1 and ×2, including a normal tackle. Check the ball, both boots, the defender's recovery and a seek midway through the move.

[All 16 plans](README.md) · [First ten changes](README.md#first-ten-changes)

## Implementation · 27 December 2026

[First pass #2006](https://github.com/ch-leon/nrl-sim/issues/2006) deepens the plant on the actual step and brings the free knee through the gap. A fend now remembers the direction of contact. The runner reaches towards the beaten defender's shirt, including when the tackle comes from behind. The defender carries the first part of his momentum into the palm, then recoils away. A late wrestle escape has a longer strain against the grip than an instant bump.

The ball stays on the carrying stride. Only the active pair, matched by player and tick, share the reach. The motion preference keeps the simpler step and palm. [Step](../../../tests/labs/trial/jinkMotion.test.ts), [palm](../../../tests/labs/trial/miss.test.ts) and [contact](../../../tests/labs/trial/collisions.test.ts) checks cover the supporting foot, the free wrist and the release.

Try `?artTrial=88#lab?seed=1` around 1361–1364 for the cut, 2003 for a bump and 2011–2014 for the fend on the next defender. On seed 7 the hold starts at 506 and the runner fights free at 535.
