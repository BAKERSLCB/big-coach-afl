# Aussie rules: every match number

The numbers in [`src/match/aussie/knobs.ts`](../../src/match/aussie/knobs.ts). Change a value there
and its row here in the same PR: `tests/match/aussie/knobs.test.ts` fails when the two disagree.
Percentages are written as whole numbers, distances are metres and times are seconds.

**From** says where a value was decided: a section of the
[match design](aussie-rules-live-match.md), the [whole-game plan](../plans/aussie-rules-whole-game.md),
`A1` for a starting value set while building that slice, or `look` for one set or moved when the shape, the pack
and the restarts were tuned by eye and by reading ([Decided while building](aussie-rules-live-match.md#decided-while-building)).
All of them are to be revisited in A2 and A8.

Try a value without editing code:

```bash
npm run aussie -- --knobs mark.attacker:34,kick.long:55
npm run aussie -- --home local --away mallee --swap 0,11 --seeds 110      # with and without a swap
```

or in the lab: `/#aussielab?knobs=mark.attacker:34`.

| Name | Value | What it does | From |
|---|---|---|---|
| `stat.baseline` | 60 | Rating the spec's percentages are written for | §5 |
| `fit.natural` | 100 | % of his stats a man brings to his own position | plan |
| `fit.related` | 92 | … to a related one (key defender to key forward) | plan |
| `fit.unrelated` | 80 | … to any other | plan |
| `height.from` | 190 | Height, cm, that adds nothing | §5.2 |
| `height.perCm` | 0.5 | Aerial and Ruck points a centimetre | §5.2 |
| `height.cap` | 6 | Most points height can add or take | §5.2 |
| `passage.count` | 7 | Passages in a lab match. Seven of them last about seven minutes | look |
| `passage.cap` | 75 | Seconds from the bounce before a passage is called off. A longer one ends in a goal more often, and hides what a swap costs ([why](#the-swing)) | look |
| `passage.last` | 12 | A behind or a ball out with less than this left, seconds, ends the passage as well. Before it, one in ten was blown up a moment after a throw-in | look |
| `passage.deadPause` | 1.8 | Seconds held on a behind, a ball out or time | look |
| `passage.goalPause` | 4.2 | … after a goal, while they get round him and start back | look |
| `passage.party` | 2.2 | Seconds his mates stay round him before they head back | look |
| `passage.setUp` | 3 | Seconds the men are given to get back for a bounce. They pace themselves to it | look |
| `passage.resetLeast` | 1.5 | Least seconds before the bounce once the ball is in the middle | look |
| `passage.resetMost` | 6 | Most | look |
| `passage.near` | 9 | Metres from his spot a man who is not in the middle may still be at the bounce | look |
| `kick.short` | 90 | % on target up to `shortTo` | §5.1 |
| `kick.medium` | 76 | % on target up to `mediumTo` | §5.1 |
| `kick.long` | 60 | % on target beyond that | §5.1 |
| `kick.shortTo` | 12 | Metres a short kick reaches | §5.1 |
| `kick.mediumTo` | 20 | Metres a medium kick reaches | §5.1 |
| `kick.longTo` | 32 | Longest pass anyone tries, metres | §5.1 |
| `kick.pressure` | 15 | Points off a kick under pressure | §5.1 |
| `kick.perDelivery` | 0.4 | Points a point of Delivery from 60 | §5.1 |
| `kick.clearBy` | 2 | Metres clear that make a mark uncontested. The spec says 2.5 | look |
| `kick.clearMark` | 92 | % an uncontested kick is held | §5.1 |
| `kick.markFrom` | 10 | Metres a kick must travel to be a mark | §5.1 |
| `kick.missLeast` | 3 | Nearest a missed kick lands to its target, metres | A1 |
| `kick.missMost` | 7 | Furthest | A1 |
| `kick.speed` | 19 | Metres a second along the ground | A1 |
| `kick.peakShort` | 1.7 | Height of a short kick, metres. Higher gives the defender longer | A1 |
| `kick.peakMedium` | 3.2 | Height of a medium kick | A1 |
| `kick.peakLong` | 7 | Height of a long kick | A1 |
| `kick.switchAcross` | 18 | Metres across that count as a switch | A1 |
| `kick.switchGain` | 14 | Most metres forward a switch can go | A1 |
| `handball.free` | 92 | % to a teammate within `freeTo` | §5.1 |
| `handball.guarded` | 78 | % beyond that | §5.1 |
| `handball.freeTo` | 6 | Metres | §5.1 |
| `handball.most` | 12 | Longest handball, metres | §5.1 |
| `handball.pressure` | 15 | Points off under pressure | §5.1 |
| `handball.perHandling` | 0.4 | Points a point of Handling from 60 | §5.1 |
| `handball.speed` | 13 | Metres a second | A1 |
| `mark.attacker` | 25 | Share marked by the attacker. The spec says 30 | look |
| `mark.defender` | 13 | Share marked by the defender. The spec says 20 | look |
| `mark.spoil` | 46 | Share spoiled. The spec says 34, which left more marks held in a pack than spoiled | look |
| `mark.drop` | 9 | Share dropped | §5.2 |
| `mark.free` | 0 | Share that is a free kick. **0 until A3**; the spec's 7 is spread over the rest | §5.2 |
| `mark.reach` | 2.2 | Metres from the drop a man can contest it | A1 |
| `mark.perPoint` | 0.5 | Points a point of Aerial edge | §5.2 |
| `mark.most` | 10 | Most points Aerial can move | §5.2 |
| `mark.front` | 4 | Points for the front spot | A1 |
| `mark.runUp` | 3 | Points for a run at it | A1 |
| `mark.runUpFrom` | 4.5 | Metres a second that count as a run | A1 |
| `mark.extraDefender` | 9 | Points off for each extra defender | §5.2 |
| `mark.extraAttacker` | 6 | Points on for each extra attacker | §5.2 |
| `mark.spoilLeast` | 2.5 | Shortest a spoil travels, metres | A1 |
| `mark.spoilMost` | 6 | Furthest | A1 |
| `mark.setBack` | 1.7 | Seconds a man takes after a mark | look |
| `mark.playOn` | 1.2 | Seconds when he plays on at once | look |
| `mark.playOnClear` | 5 | Metres clear he needs to do that | look |
| `mark.stand` | 5 | Metres from the kicker the man on the mark stands it, at this ground's scale | A1.5 |
| `contest.lead` | 0.7 | Seconds before it lands that a ball in the air is settled, so men can leave the ground in time | A1.5 |
| `wind.kick` | 0.3 | Seconds from making up his mind to the ball leaving his boot. Comes out of `choose.think` | A1.5 |
| `wind.snap` | 0.2 | … for a snap | A1.5 |
| `wind.handball` | 0.15 | … for a handball | A1.5 |
| `wind.pace` | 0.75 | Share of his running pace while he does it | A1.5 |
| `loose.perMetre` | 10 | Points a metre closer | §5.3 |
| `loose.perPoint` | 0.5 | Points a point of Ground ball | §5.3 |
| `loose.most` | 15 | Most points Ground ball can move | §5.3 |
| `loose.reach` | 2 | Metres from the ball a man is in the contest | A1 |
| `loose.grab` | 0.9 | Metres the nearest must reach before it is picked up | A1 |
| `loose.extraAttacker` | 5 | Points for each teammate also there | A1 |
| `loose.rollMost` | 5 | Furthest a loose ball rolls, metres | A1 |
| `tackle.away` | 40 | Share handballed away in time | §5.4 |
| `tackle.spill` | 22 | Share spilled. The other three rows arrive with A3 | §5.4 |
| `tackle.reach` | 1.05 | Metres to lay a tackle | look |
| `tackle.perPoint` | 0.5 | Points a point of Ground ball over Pressure | A1 |
| `tackle.most` | 15 | Most that can move | A1 |
| `tackle.stun` | 0.7 | Seconds both are out of it | A1 |
| `tackle.prior` | 0.55 | Seconds with the ball before he can be tackled | look |
| `tackle.safe` | 0.4 | Seconds more for a man who won it on the ground in traffic, so he is seen with it | look |
| `tackle.holdLeast` | 0.5 | Least seconds he is held before the ball comes out | A1.5 |
| `tackle.holdMost` | 0.9 | Most | A1.5 |
| `tackle.drag` | 1.4 | Metres a second he drags the tackler meanwhile | A1.5 |
| `tackle.down` | 1.1 | Seconds a man taken to ground is out of it | A1.5 |
| `ruck.perPoint` | 0.5 | Points a point of Ruck edge | §5.5 |
| `ruck.most` | 25 | Most Ruck can move | §5.5 |
| `ruck.toHand` | 60 | % of won taps that reach a midfielder | §5.5 |
| `ruck.up` | 1.3 | Seconds the bounce is in the air | A1 |
| `ruck.peak` | 5 | Height of the bounce, metres | A1 |
| `shot.close` | 88 | % goal, set shot in front, inside `closeTo` | §5.6 |
| `shot.near` | 70 | … inside `nearTo` | §5.6 |
| `shot.far` | 50 | … inside `farTo` | §5.6 |
| `shot.beyond` | 28 | … beyond the arc | §5.6 |
| `shot.closeTo` | 12 | Metres | §5.6 |
| `shot.nearTo` | 20 | Metres | §5.6 |
| `shot.farTo` | 31 | Metres | §5.6 |
| `shot.most` | 38 | Longest shot anyone takes, metres | A1 |
| `shot.angle` | 30 | Points off at the tightest angle | §5.6 |
| `shot.onRun` | 12 | Points off on the run | §5.6 |
| `shot.snap` | 20 | Points off for a snap under pressure | §5.6 |
| `shot.perKicking` | 0.5 | Points a point of Kicking from 60 | §5.6 |
| `shot.behind` | 75 | % of misses that are a behind | §5.6 |
| `shot.back` | 6 | Metres he walks back for a set shot | A1.5 |
| `shot.walk` | 2.3 | Seconds that takes | A1.5 |
| `shot.sight` | 1.2 | Seconds looking at the goals | A1.5 |
| `shot.runIn` | 1.9 | Seconds running in | A1.5 |
| `shot.short` | 1.2 | Metres short of his mark he kicks it | A1.5 |
| `shot.runWorth` | 2.5 | Points a shot must be worth before a moving man takes it | look |
| `shot.setWorth` | 2.2 | … before a man with a mark takes it, from where he would kick it | look |
| `choose.think` | 1.2 | Seconds before a man in space decides | look |
| `choose.rushed` | 0.7 | … with someone on him | look |
| `choose.again` | 0.5 | … after he has run on | look |
| `choose.carryMost` | 18 | Most metres carried | §5.1 |
| `choose.bounceEvery` | 9 | Metres between running bounces | §5.1 |
| `choose.pressureAt` | 3 | Metres to the nearest opponent that count as pressure | A1 |
| `choose.worthBack` | 0.4 | Points having the ball is worth on your own goal line | A1 |
| `choose.worthFront` | 3.8 | … on theirs | look |
| `choose.turnover` | 0.8 | How much of the other side's gain counts against a risky ball | A1 |
| `choose.free` | 0.8 | Points for finding a man in space | A1 |
| `choose.noise` | 0.7 | Spread of a decision, points. Higher is less predictable | A1 |
| `choose.kickLeast` | 10.5 | Shortest kick, metres. Under `kick.markFrom` it cannot be a mark | look |
| `choose.pack` | 1.6 | Points off a kick to a covered man outside the 50 | look |
| `choose.back` | 0.8 | Points off a kick that goes backward, and twice that near his own goal | look |
| `choose.giveBack` | 4 | Seconds after a kick lands before it can go back to the man who kicked it | look |
| `choose.line` | 28 | Long down the line when nobody is on: metres | look |
| `choose.lineIn` | 9 | … how far in from the boundary it is aimed, metres | look |
| `choose.lineWorth` | 0.6 | … and the points it is worth to him | look |
| `choose.target` | 0.08 | Points a kick into the 50 gains for each point of Aerial a key forward has over his man. **What sends the ball to a tall you swing forward** | A1 |
| `choose.handball` | 1.1 | Points a handball gives up against a kick | look |
| `choose.handballRushed` | 0.6 | … with a man on him | look |
| `shape.follow` | 0.48 | How far the whole side slides up and down with the ball, 0 to 1 | look |
| `shape.across` | 0.22 | … and across | A1 |
| `shape.deepest` | 9 | Nearest to either goal line anybody holds a spot, metres | look |
| `shape.wide` | 7 | Metres in from the boundary the wing holds his width | look |
| `shape.guardOff` | 2.2 | Metres goal side a defender stands when the ball is near | look |
| `shape.sag` | 3 | Metres further off he gets as the ball goes away. **With `guardOff`, what sets how glued the pairs look** | look |
| `shape.sagFrom` | 9 | Metres from his man to the ball before he sags at all | look |
| `shape.sagOver` | 15 | Metres over which he sags the lot | look |
| `shape.offMost` | 2.3 | Most metres one man stands off further than another. Each has his own | look |
| `shape.fold` | 0.16 | How far a sagging man folds in toward the corridor, 0 to 1 | look |
| `shape.danger` | 28 | An opponent this near goal, metres … | look |
| `shape.dangerBall` | 58 | … with the ball this near it is minded closely | look |
| `shape.dangerSag` | 0.5 | Share of the sag left then | look |
| `shape.zone` | 0.45 | How far the forwards drift back to their own spots when the ball is a long way away, 0 to 1 | look |
| `shape.zoneFrom` | 26 | Metres that counts from | look |
| `shape.lateLeast` | 0.2 | Least seconds a defender is behind what his man is doing. Each has his own | look |
| `shape.lateMost` | 0.6 | Most | look |
| `shape.fidget` | 1.6 | Metres a place moves before a man far from the ball bothers to go with it | look |
| `shape.slip` | 1.5 | Metres an attacker works himself off the nearest man while he waits | look |
| `shape.react` | 0.5 | Seconds before a defender reads a kick off the boot | look |
| `shape.read` | 0.035 | Seconds later he is to that, and to his man, for each point of Footy IQ under 60, position fit included. Sooner over it. **What makes a forward sent back cost something** | look |
| `shape.leadFrom` | 9 | Nearest a man leads from, metres | look |
| `shape.leadTo` | 42 | Furthest | A1 |
| `shape.leadLength` | 13 | Metres in a lead | A1 |
| `shape.leadLeast` | 1.2 | Least seconds in a lead | look |
| `shape.leadMost` | 1.9 | Most, before he breaks off | look |
| `shape.leadRest` | 3 | Seconds before he goes again | look |
| `shape.leaders` | 3 | Men leading at once. Without a limit ten or more were within 8 m of the ball 1.5% of the time; at 3 it is 0.2% | A1 |
| `shape.spareLeast` | 12 | The spare man back: nearest he plays to the ball, metres | look |
| `shape.spareMost` | 26 | … and furthest | look |
| `shape.spareFor` | 5 | Seconds he has the job before it can pass to another | look |
| `shape.outletOff` | 4.5 | The runner past for a handball: metres to the side | look |
| `shape.outletPace` | 4.5 | … metres a second he goes by at | look |
| `shape.outletFrom` | 16 | … furthest he comes from, metres | look |
| `shape.coverOff` | 7 | Metres goal side of the ball the second man covers from while the first one presses | look |
| `shape.walk` | 1.5 | Slowest anybody moves to a place, metres a second | look |
| `shape.hurry` | 1.3 | How hard a man goes at the gap to his place. Higher closes it sooner | look |
| `shape.jog` | 0.62 | Share of top speed when jogging | A1 |
| `shape.run` | 0.88 | … when running | A1 |
| `pack.up` | 3 | Most men up for one ball, both sides together. With two crumbers that is five in it | look |
| `pack.front` | 2.6 | Metres in front of the drop one crumber waits | look |
| `pack.back` | 2.4 | … and behind it the other | look |
| `pack.early` | 0.25 | Seconds before it lands they go in | look |
| `pack.clear` | 6.5 | Metres everybody else keeps off a pack, a loose ball or a tackle | look |
| `pack.second` | 1.6 | The second man after a loose ball goes in only if he is this close behind the first, metres | look |
| `throwIn.far` | 9 | Metres in from the line it is thrown | look |
| `throwIn.up` | 1.3 | Seconds in the air | look |
| `throwIn.peak` | 5.5 | Height, metres | look |
| `throwIn.least` | 1.4 | Least seconds before it comes in | look |
| `throwIn.most` | 4 | Most, waiting for the rucks | look |
| `throwIn.ruckFrom` | 26 | Metres the ruck will come for it. Further off, the nearest tall goes up | look |
| `throwIn.clear` | 9 | Metres the men not in it keep off | look |
| `kickIn.out` | 3.5 | Metres in front of his goal line he kicks from | look |
| `kickIn.least` | 0.6 | Least seconds before the ball is tossed to him | look |
| `kickIn.most` | 5 | Most, waiting for him to get there | look |
| `kickIn.toss` | 0.7 | Seconds the toss takes | look |
| `kickIn.look` | 1.5 | Seconds he looks for somebody | look |
| `kickIn.stand` | 8 | Metres from him the man on the mark stands | look |
| `kickIn.zone` | 6 | Metres up the ground from each man kicking in that the other side sets up | look |

## Readings, 30 December 2026

**Even sides**, 300 runs of seven passages (`npm run aussie -- --seeds 300`). A match lasts 7.1 minutes and
a passage 61 seconds. In each passage there are 8.0 kicks, 5.3 handballs, 4.8 marks (0.8 contested, 0.2 big grabs), 1.1 spoils
and 3.2 tackles; 59% end in a goal and 25% on the clock, the rest on a behind or a ball out close to the cap.
Goals are 55% of goals and behinds.

**Does it look right.** The same command prints these, from the first 40 runs.

| Reading | Before | Now | Aim |
|---|---|---|---|
| Glued: pairs away from the ball within 3 m of each other | 81% | 24% | under 25% |
| Gap from an attacker to his man | 2.6 m | 5.5 m | 4.2 to 5.5 m |
| Heap: six or more within 3.5 m of the ball, share of play | 2.3% | 0.1% | none |
| Control to disposal, middle value | 0.75 s | 1.2 s | 1.2 to 1.6 s |
| Kicks to handballs | 2.5 | 1.7 | 1.5 to 2.0 |
| Contested share of marks | 33% | 17% | 15 to 22% |
| Spoils for each contested mark | 0.8 | 1.3 | over 1 |
| Kicks that go backward | 20% | 4% | few |
| … straight back to the man who kicked it | 5.4% | 0.3% | none |

The 0.3% come back to him through other hands, six seconds or more after his kick. "Before" is the first build of A1,
measured the same way.

### The swing

Walsh, the star key defender, swaps with Hogan, the full forward, before the first bounce. 660 matches,
each played with and without the swap on the same seed (three blocks of 220, from 1, 1001 and 2001):

| A match | Without | With | Change (95%) |
|---|---|---|---|
| Our kicks into the 50 meant for the full forward | 4.29 | 5.21 | +0.91 ± 0.20 |
| … and marked by us | 1.46 | 2.48 | +1.02 ± 0.14 |
| Their kicks to their full forward, marked by them | 1.08 | 2.40 | +1.33 ± 0.14 |
| Points for | 13.7 | 16.4 | +2.7 ± 0.8 |
| Points against | 13.1 | 16.4 | +3.3 ± 0.8 |
| Margin | +0.6 | 0.0 | −0.7 ± 1.4 |

Points for and points against each rise by more than the noise in all three blocks. So it is worth a
goal every other match and costs a little more than that: a gamble for a side that needs goals, not a free
upgrade. The two preset teams were set to ask that question, so this is not evidence about any other pair of sides.

Two things had hidden the price, and both will come back if they are undone:

- **A passage ends at a goal**, so every extra goal of ours also took away a passage they might have scored in. With the
  cap at 110 seconds the swap was worth +1.7 for and +1.6 against, and the match was 44 seconds shorter for it. At 75 seconds it was +3.2 and +2.5
  on the same 400 seeds.
- **Every defender read the play equally well**, so Stamatis only took shots his mates would have had. With `shape.read` at 0 the swap
  gave +3.2 and cost +1.7; at 0.035 it gave +3.3 and cost +2.7 on the same 330 seeds.
