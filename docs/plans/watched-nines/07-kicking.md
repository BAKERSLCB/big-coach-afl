# 7. Let the footy tell the story of a kick

A bomb hangs up long enough for the catcher to shuffle backwards, the chasers to close and the hill to look up. When it drops, the catcher's arms come down around the same ball that left the kicker's boot. A spill should change the mood immediately.

## First useful build

Take the existing strike, eyes-up and contest pictures through one complete kick. Use the recorded release, ball centre, height, flight and collision ticks in `src/match/core/ball.ts`, `view/eyesUp.ts`, `bombContest.ts` and `kickLayer.ts`. Let a tight spiral read differently from an end-over-end drop kick. On a grubber, rotate the long axis towards each actual bounce. Match the boot, turf and hands sounds to those contacts. Keep the ball silhouette distinct from grass, socks and posts.

| Then add | Picture | Negative case |
|---|---|---|
| Cross-field contest | Frame the target corner, both chasers, leap and landing | A lone catcher can still take it cleanly |
| 40/20 | Show the bounce and line crossing together | A long kick on the full gets the real ruling |
| Field goal | Deep pocket, closing defender, drop, strike, ball through the posts | A miss stays a miss with no early cheer |
| Short restart | Pack of jumpers, tap or take, one change of ownership | Stay quiet if nobody contests |

## Decisions for another pass

Use the existing chip and field-goal charge-down outcomes first. A banana kick, new wind drift or rebound off the upright needs a real trajectory and ruling before we draw it. Agree on eligible decisions, chase law, metres and possession impact with the rules owner. Compare the current kick distribution and new option with the balance harness. Coordinate [weather](12-weather.md) and [audio #635](https://github.com/ch-leon/nrl-sim/issues/635).

**Done when** a clean catch, a spill, a bouncing kick and a missed goal can be followed at phone scale with sound off. With sound on, the impact belongs to the visible boot, hands or turf. Check seek, mute, pause, ×4 and Reduce Motion. No duplicate strike on resume.

[All 16 plans](README.md) · [First ten changes](README.md#first-ten-changes)
