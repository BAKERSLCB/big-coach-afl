# Aussie rules: every match number

The numbers in [`src/match/aussie/knobs.ts`](../../src/match/aussie/knobs.ts). Change a value there
and its row here in the same PR: `tests/match/aussie/knobs.test.ts` fails when the two disagree.
Percentages are written as whole numbers, distances are metres and times are seconds.

**From** says where a value was decided: a section of the
[match design](aussie-rules-live-match.md), the [whole-game plan](../plans/aussie-rules-whole-game.md),
or `A1` for a starting value set while building this slice, to be revisited in A2 and A8.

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
| `passage.count` | 10 | Passages in a lab match | A1 |
| `passage.cap` | 75 | Seconds of play before a passage is called off | A1 |
| `passage.deadPause` | 2.2 | Seconds held on a score or a ball out | A1 |
| `passage.goalPause` | 3.4 | … after a goal, while they get round him | A1.5 |
| `passage.resetMost` | 8 | Most seconds to get set for the bounce | A1 |
| `kick.short` | 90 | % on target up to `shortTo` | §5.1 |
| `kick.medium` | 76 | % on target up to `mediumTo` | §5.1 |
| `kick.long` | 60 | % on target beyond that | §5.1 |
| `kick.shortTo` | 12 | Metres a short kick reaches | §5.1 |
| `kick.mediumTo` | 20 | Metres a medium kick reaches | §5.1 |
| `kick.longTo` | 32 | Longest pass anyone tries, metres | §5.1 |
| `kick.pressure` | 15 | Points off a kick under pressure | §5.1 |
| `kick.perDelivery` | 0.4 | Points a point of Delivery from 60 | §5.1 |
| `kick.clearBy` | 2.5 | Metres clear that make a mark uncontested | §5.1 |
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
| `mark.attacker` | 30 | Share marked by the attacker | §5.2 |
| `mark.defender` | 20 | Share marked by the defender | §5.2 |
| `mark.spoil` | 34 | Share spoiled | §5.2 |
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
| `mark.setBack` | 1.5 | Seconds a man takes after a mark | A1 |
| `mark.playOn` | 0.6 | Seconds when he plays on at once | A1 |
| `mark.playOnClear` | 7 | Metres clear he needs to do that | A1 |
| `mark.stand` | 5 | Metres from the kicker the man on the mark stands it, at this ground's scale | A1.5 |
| `contest.lead` | 0.7 | Seconds before it lands that a ball in the air is settled, so men can leave the ground in time | A1.5 |
| `contest.perSide` | 2 | Most men a side sends up for one ball | A1.5 |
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
| `tackle.reach` | 1.15 | Metres to lay a tackle | A1 |
| `tackle.perPoint` | 0.5 | Points a point of Ground ball over Pressure | A1 |
| `tackle.most` | 15 | Most that can move | A1 |
| `tackle.stun` | 0.7 | Seconds both are out of it | A1 |
| `tackle.prior` | 0.35 | Seconds with the ball before he can be tackled | A1 |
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
| `shot.runWorth` | 2.8 | Points a shot must be worth before a moving man takes it | A1 |
| `shot.setWorth` | 2.2 | … before a man with a mark takes it | A1 |
| `choose.think` | 0.75 | Seconds before a man in space decides | A1 |
| `choose.rushed` | 0.42 | … with someone on him | A1 |
| `choose.again` | 0.45 | … after he has run on | A1 |
| `choose.carryMost` | 18 | Most metres carried | §5.1 |
| `choose.bounceEvery` | 9 | Metres between running bounces | §5.1 |
| `choose.pressureAt` | 3 | Metres to the nearest opponent that count as pressure | A1 |
| `choose.worthBack` | 0.4 | Points having the ball is worth on your own goal line | A1 |
| `choose.worthFront` | 3.2 | … on theirs | A1 |
| `choose.turnover` | 0.8 | How much of the other side's gain counts against a risky ball | A1 |
| `choose.free` | 0.8 | Points for finding a man in space | A1 |
| `choose.noise` | 0.7 | Spread of a decision, points. Higher is less predictable | A1 |
| `choose.kickLeast` | 8 | Shortest kick, metres | A1 |
| `choose.target` | 0.08 | Points a kick into the 50 gains for each point of Aerial a key forward has over his man. **What sends the ball to a tall you swing forward** | A1 |
| `choose.handball` | 1.6 | Points a handball gives up against a kick | A1 |
| `choose.handballRushed` | 1.1 | … with a man on him | A1 |
| `shape.follow` | 0.42 | How far the whole side slides up and down with the ball, 0 to 1 | A1 |
| `shape.across` | 0.22 | … and across | A1 |
| `shape.guardOff` | 2.4 | Metres goal side a defender stands | A1 |
| `shape.zone` | 0.6 | How far he drops off when the ball is a long way away, 0 to 1 | A1 |
| `shape.zoneFrom` | 28 | Metres that counts from | A1 |
| `shape.react` | 0.4 | Seconds before defenders read a kick | A1 |
| `shape.leadFrom` | 10 | Nearest a man leads from, metres | A1 |
| `shape.leadTo` | 42 | Furthest | A1 |
| `shape.leadLength` | 13 | Metres in a lead | A1 |
| `shape.leadTime` | 1.9 | Most seconds in a lead | A1 |
| `shape.leadRest` | 2.4 | Seconds before he goes again | A1 |
| `shape.leaders` | 3 | Men leading at once. Without a limit ten or more were within 8 m of the ball 1.5% of the time; at 3 it is 0.2% | A1 |
| `shape.helpers` | 2 | Extra men a side sends to a drop | A1 |
| `shape.foot` | 2.6 | Metres in front of the pack the smalls wait | A1 |
| `shape.chasers` | 2 | Men a side sends after a loose ball | A1 |
| `shape.jog` | 0.62 | Share of top speed when jogging | A1 |
| `shape.run` | 0.88 | … when running | A1 |

## A1 readings, 29 December 2026

**Even sides**, 200 runs of ten passages (`npm run aussie -- --seeds 200`): 36.6 seconds a passage; 6.7 kicks,
2.4 handballs, 4.0 marks (1.8 contested, 0.3 big grabs), 1.4 spoils and 2.8 tackles in each. A passage
ends in a goal 38% of the time, a behind 34%, out of bounds 23% and on the clock 5%. Goals are 53% of
scoring shots, inside the 50–60% band. Contested marks are nearly half of all marks, against about a fifth in the
design's [targets](aussie-rules-live-match.md#9-balance-targets). Look at that first in A2.

**The swing.** Walsh, the star key defender, swaps with Hogan, the full forward, before the first
bounce. 440 runs of ten passages, each played with and without the swap on the same seed (four
blocks of 110 seeds, from 1, 1001, 2001 and 3001):

| A run of ten passages | Without | With | Change (95%) |
|---|---|---|---|
| Our kicks into the 50 meant for the full forward | 3.63 | 4.73 | +1.11 ± 0.25 |
| … and marked by us | 1.44 | 2.16 | +0.73 ± 0.15 |
| Their kicks to their full forward, marked by them | 1.61 | 2.44 | +0.83 ± 0.17 |
| Points for | 12.35 | 13.92 | +1.57 ± 0.94 |
| Points against | 13.38 | 15.85 | +2.46 ± 1.01 |
| Margin | −1.03 | −1.93 | −0.90 ± 1.60 |

So the ball goes to Walsh, and it scores. It costs more at the other end, where Stamatis marks over
Hogan. On average it loses a little, which is the point: it is a gamble for a side that needs goals,
not a free upgrade. The two preset teams were set to ask that question, so this is not evidence
about any other pair of sides.
