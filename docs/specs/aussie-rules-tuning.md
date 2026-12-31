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
| `match.quarter` | 120 | Seconds on the clock in a quarter. It stops from a goal to the next bounce | §2, O1 |
| `match.quarters` | 4 | Quarters. The sides change ends between them | §2 |
| `match.outro` | 5 | Seconds the men are still out there after the last siren | look |
| `match.lastGoal` | 2.6 | Seconds held on a goal kicked after a siren, before the break or the end | look |
| `match.pullUp` | 2.4 | A break: seconds the siren is left to be a siren. Then the coach's card comes up, and the men start for the other end | A2 |
| `match.change` | 17 | … and seconds in all until they are set at the other end. **Start** goes straight to the end of it | A2 |
| `passage.deadPause` | 1.8 | Seconds held on a behind, a ball out or time | look |
| `passage.goalPause` | 3.8 | … after a goal, while they get round him and start back | look |
| `passage.party` | 3.4 | Seconds his mates stay round him before they head back | look |
| `passage.mob` | 4 | Men who get round the scorer | look |
| `passage.mobFrom` | 25 | Furthest one comes from, metres | look |
| `passage.clearOf` | 3.4 | Metres the men who have been beaten keep from the scorer | look |
| `passage.setUp` | 3 | Seconds the men are given to get back for a bounce. They pace themselves to it | look |
| `passage.resetLeast` | 1.5 | Least seconds before the bounce once the ball is in the middle | look |
| `passage.resetMost` | 6 | Most | look |
| `passage.ruckWait` | 4 | Seconds more a bounce or a throw-in waits for a ruck who is not within a metre of his place | look |
| `passage.near` | 15 | Metres from his spot a man who is not in the middle may still be at the bounce | look |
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
| `mark.attacker` | 26 | Share marked by the attacker. The spec says 30 | look |
| `mark.defender` | 13 | Share marked by the defender. The spec says 20 | look |
| `mark.spoil` | 45 | Share spoiled. The spec says 34, which left more marks held in a pack than spoiled | look |
| `mark.drop` | 9 | Share dropped | §5.2 |
| `mark.free` | 0 | Share that is a free kick. **0 until A3**; the spec's 7 is spread over the rest | §5.2 |
| `mark.reach` | 2.2 | Metres from the drop a man can contest it | A1 |
| `mark.stretch` | 1.6 | Metres short of a dropping kick a man can still get a hand to it when nobody is under it | look |
| `mark.halfVolley` | 60 | % he takes it on the half volley then. The rest he fumbles | look |
| `mark.perPoint` | 0.5 | Points a point of Aerial edge | §5.2 |
| `mark.most` | 10 | Most points Aerial can move | §5.2 |
| `mark.front` | 4 | Points for the front spot | A1 |
| `mark.runUp` | 3 | Points for a run at it | A1 |
| `mark.runUpFrom` | 5.2 | Metres a second that count as a run. At 4.5 there were 2.0 big grabs in four quarters, over the band | A2 |
| `mark.known` | 30 | Percentage points of spoils that become marks to the other side when everybody knows who it is for and he is no better than his man (`call.tell`). **What makes Go long cost without a mismatch** | §7 |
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
| `loose.prop` | 1.7 | Times harder a man stops and turns for a loose ball when he is about to run past it | look |
| `tackle.away` | 40 | Share handballed away in time | §5.4 |
| `tackle.spill` | 22 | Share spilled. Holding the ball arrives with A3 | §5.4 |
| `tackle.miss` | 12 | % of tackles the man with the ball breaks | §5.4 |
| `tackle.reach` | 1.3 | Metres to lay a tackle | look |
| `tackle.notice` | 0.2 | Seconds from going for him to having hold of him, so the arms go out first | look |
| `tackle.lunge` | 0.9 | Seconds a tackler who got nothing is out of it | look |
| `tackle.perPoint` | 0.5 | Points a point of Ground ball over Pressure | A1 |
| `tackle.most` | 15 | Most that can move | A1 |
| `tackle.stun` | 0.7 | Seconds both are out of it | A1 |
| `tackle.prior` | 0.3 | Seconds with the ball before he can be tackled | look |
| `tackle.safe` | 0.3 | Seconds more for a man who won it on the ground in traffic, so he is seen with it | look |
| `tackle.holdLeast` | 0.5 | Least seconds he is held before the ball comes out | A1.5 |
| `tackle.holdMost` | 0.9 | Most | A1.5 |
| `tackle.drag` | 1.4 | Metres a second he drags the tackler meanwhile | A1.5 |
| `tackle.down` | 1.1 | Seconds a man taken to ground is out of it | A1.5 |
| `tackle.trap` | 10 | Not got away, % that is locked up under them: a ball-up | A2 |
| `tackle.trapEach` | 12 | … and more for each other man right there on top of it | A2 |
| `tackle.trapNear` | 3 | … within this many metres | A2 |
| `tackle.trapHold` | 1.2 | Seconds he is held before the umpire has seen enough. Longer than any other tackle, so it is seen that it is not coming out | A2 |
| `ruck.perPoint` | 0.5 | Points a point of Ruck edge | §5.5 |
| `ruck.most` | 25 | Most Ruck can move | §5.5 |
| `ruck.toHand` | 60 | % of won taps that reach a midfielder | §5.5 |
| `ruck.up` | 1.3 | Seconds the bounce is in the air | A1 |
| `ruck.peak` | 5 | Height of the bounce, metres | A1 |
| `ruck.late` | 1.8 | Metres from the drop beyond which a ruck does not get a hand to it when the other one is there | look |
| `shot.close` | 92 | % goal, set shot in front, inside `closeTo`. The spec says 88 | look |
| `shot.near` | 87 | … inside `nearTo`. The spec says 70 | look |
| `shot.far` | 73 | … inside `farTo`. The spec says 50 | look |
| `shot.beyond` | 42 | … beyond the arc. The spec says 28 | look |
| `shot.closeTo` | 12 | Metres | §5.6 |
| `shot.nearTo` | 20 | Metres | §5.6 |
| `shot.farTo` | 31 | Metres | §5.6 |
| `shot.most` | 38 | Longest shot anyone takes, metres | A1 |
| `shot.angle` | 24 | Points off at the tightest angle. The spec says 30 | look |
| `shot.onRun` | 7 | Points off on the run. The spec says 12 | look |
| `shot.snap` | 14 | Points off for a snap under pressure. The spec says 20 | look |
| `shot.perKicking` | 0.5 | Points a point of Kicking from 60 | §5.6 |
| `shot.behind` | 75 | % of misses that are a behind | §5.6 |
| `shot.post` | 0.4 | Metres outside the goal post that count as having hit it | look |
| `shot.back` | 6 | Metres he walks back for a set shot | A1.5 |
| `shot.walk` | 2.3 | Seconds that takes | A1.5 |
| `shot.sight` | 1.2 | Seconds looking at the goals | A1.5 |
| `shot.runIn` | 1.9 | Seconds running in | A1.5 |
| `shot.short` | 1.2 | Metres short of his mark he kicks it | A1.5 |
| `shot.lane` | 4.5 | Metres either side of the line from him to the goals that everybody but the man on the mark clears out of | look |
| `shot.runWorth` | 1.9 | Points a shot must be worth before a moving man takes it. Was 2.2 | A2 |
| `shot.setWorth` | 1.9 | … before a man with a mark takes it, from where he would kick it. Was 2.2 | A2 |
| `shot.eager` | 1 | Points a shot is worth on top of its chance, against giving it to somebody else | look |
| `choose.think` | 1.2 | Seconds before a man in space decides | look |
| `choose.rushed` | 0.7 | … with someone on him | look |
| `choose.again` | 0.5 | … after he has run on | look |
| `choose.carryMost` | 18 | Most metres carried | §5.1 |
| `choose.bounceEvery` | 9 | Metres between running bounces | §5.1 |
| `choose.pressureAt` | 3 | Metres to the nearest opponent that count as pressure | A1 |
| `choose.worthBack` | 0.4 | Points having the ball is worth on your own goal line | A1 |
| `choose.worthFront` | 5.4 | … on theirs. Was 4.4 | A2 |
| `choose.turnover` | 0.65 | How much of the other side's gain counts against a risky ball. Was 0.8 | A2 |
| `choose.free` | 0.8 | Points for finding a man in space | A1 |
| `choose.noise` | 0.7 | Spread of a decision, points. Higher is less predictable | A1 |
| `choose.kickLeast` | 10.5 | Shortest kick, metres. Under `kick.markFrom` it cannot be a mark | look |
| `choose.pack` | 1.6 | Points off a kick to a covered man outside the 50 | look |
| `choose.back` | 0.8 | Points off a kick that goes backward, and twice that near his own goal | look |
| `choose.homeHand` | 1.5 | Points off a handball with nobody on him … | look |
| `choose.home` | 30 | … this near his own goals, metres | look |
| `choose.giveBack` | 4 | Seconds after a kick lands before it can go back to the man who kicked it | look |
| `choose.chain` | 2 | Handballs in a row that get nowhere before he would sooner do something else | look |
| `choose.chainGain` | 6 | Metres that count as getting somewhere | look |
| `choose.chainCost` | 4 | Points off one handball more | look |
| `choose.burnt` | 1.6 | Points off a kick to the man they last kicked at and lost it | look |
| `choose.burntFor` | 45 | Seconds they remember that | look |
| `choose.bootClear` | 1.9 | Metres in front of the boot that have to be clear of opponents | look |
| `choose.bootWide` | 0.75 | … and either side of the line | look |
| `choose.line` | 28 | Long down the line when nobody is on: metres | look |
| `choose.lineIn` | 9 | … how far in from the boundary it is aimed, metres | look |
| `choose.lineWorth` | 0.6 | … and the points it is worth to him | look |
| `choose.target` | 0.08 | Points a kick into the 50 gains for each point of Aerial a key forward has over his man. **What sends the ball to a tall you swing forward** | A1 |
| `choose.handball` | 0.6 | Points a handball gives up against a kick. Was 0.85 | A2 |
| `choose.handballRushed` | 0.45 | … with a man on him. Was 0.6 | A2 |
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
| `shape.read` | 0.03 | Seconds later he is to that, and to his man, for each point of Footy IQ under 60, position fit included. Sooner over it. **What makes a forward sent back cost something** | look |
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
| `shape.pressOff` | 1.8 | Metres the first man stands off while he cannot tackle yet or is too late to stop the kick | look |
| `shape.elbow` | 1.7 | Metres men who are not in a contest keep between them | look |
| `shape.berth` | 3.2 | Metres a team-mate gives the man with the ball | look |
| `shape.shove` | 0.3 | How hard they mind, metres a second each tick | look |
| `shape.walk` | 1.5 | Slowest anybody moves to a place, metres a second | look |
| `shape.hurry` | 1.3 | How hard a man goes at the gap to his place. Higher closes it sooner | look |
| `shape.jog` | 0.62 | Share of top speed when jogging | A1 |
| `shape.run` | 0.88 | … when running | A1 |
| `pack.up` | 3 | Most men up for one ball, both sides together. With two crumbers that is five in it | look |
| `pack.front` | 2.6 | Metres in front of the drop one crumber waits | look |
| `pack.back` | 2.4 | … and behind it the other | look |
| `pack.early` | 0.25 | Seconds before it lands they go in | look |
| `pack.clear` | 6.5 | Metres everybody else keeps off a pack, a loose ball or a tackle | look |
| `pack.room` | 3.4 | A man this near one with no part in it gets out of there, metres | look |
| `pack.second` | 1.6 | The second man after a loose ball goes in only if he is this close behind the first, metres | look |
| `pack.ring` | 2.8 | Metres the second man waits off a loose ball | look |
| `throwIn.far` | 9 | Metres in from the line it is thrown | look |
| `throwIn.up` | 1.3 | Seconds in the air | look |
| `throwIn.peak` | 5.5 | Height, metres | look |
| `throwIn.least` | 1.4 | Least seconds before it comes in | look |
| `throwIn.most` | 4 | Most, waiting for the rucks | look |
| `throwIn.ruckFrom` | 26 | Metres the ruck will come for it. Further off, the nearest tall goes up | look |
| `throwIn.clear` | 9 | Metres the men not in it keep off | look |
| `ballUp.inFrom` | 5 | Locked up nearer the line than this it is thrown up this far in, metres | A2 |
| `ballUp.up` | 1.3 | Seconds in the air | A2 |
| `ballUp.peak` | 4.6 | Height, metres | A2 |
| `ballUp.least` | 1.6 | Least seconds before it goes up | A2 |
| `ballUp.most` | 4 | Most, waiting for the rucks. `passage.ruckWait` more for one who is still coming | A2 |
| `freeKick.inFrom` | 1.5 | Out on the full: metres in from the line it is taken | look |
| `freeKick.pause` | 1.3 | Seconds between the whistle and the ball coming back to him | look |
| `kickIn.kick` | 15 | Shortest kick worth having from the goal square, metres | look |
| `kickIn.out` | 3.5 | Metres in front of his goal line he kicks from | look |
| `kickIn.least` | 0.6 | Least seconds before the ball is tossed to him | look |
| `kickIn.most` | 5 | Most, waiting for him to get there | look |
| `kickIn.toss` | 0.7 | Seconds the toss takes | look |
| `kickIn.look` | 1.5 | Seconds he looks for somebody | look |
| `kickIn.wait` | 5 | Most seconds he waits when nobody is on | look |
| `kickIn.steady` | 35 | Delivery he gains from having all day | look |
| `kickIn.stand` | 8 | Metres from him the man on the mark stands | look |
| `kickIn.zone` | 6 | Metres up the ground from each man kicking in that the other side sets up | look |
| `kickIn.pocket` | 20 | Metres the other side stands off the two short men in the pockets | look |
| `call.entries` | 3 | **Go long**: kicks into the 50 it lasts for | §7 |
| `call.target` | 3.6 | Points a kick in there gains for the key forward with the most on his man … | §7 |
| `call.second` | 0.8 | … and for the other one | §7 |
| `call.others` | 1.6 | … and loses for anybody else | §7 |
| `call.direct` | 0.5 | … and gains for every ten metres of ground made on the way there | §7 |
| `call.reach` | 14 | Metres past `kick.longTo` they will have a go at finding him from. The first one goes in sooner for it | §7 |
| `call.square` | 9 | Metres from goal he stands for it. He runs there flat out as soon as it is called, and may lead once he is there | §7 |
| `call.tell` | 3 | Times over what he has on his man counts, `mark.most` included, when everybody knows it is coming to him. **What makes it pay with a mismatch**. At 4 it was worth 9 points a match to a tall with 23, over four times what it had been | §7 |
| `call.room` | 30 | Metres from goal the other forwards keep, so he has the square to himself | §7 |
| `call.sent` | 0.8 | The spare defender stands in front of him, and is worth this many more men than one in the pack, in `mark.extraDefender` | §7 |
| `call.hold` | 15 | **Slow it down**: seconds he stands there with a mark before he moves it on … | §7 |
| `call.look` | 22 | … and the longest when there is nobody he is sure of | §7 |
| `call.sure` | 86 | % on target that is sure | §7 |
| `call.steady` | 80 | Delivery a man with a mark gains from taking his time | §7 |
| `call.safe` | 2 | Points a kick he is sure of gains | §7 |
| `call.rash` | 1.2 | … and any other one loses, unless it is going into the 50 | §7 |
| `call.noLine` | 0.6 | … and one long down the line loses | §7 |
| `call.handy` | 3 | Metres shorter a lead is run | §7 |
| `call.until` | 50 | Metres from goal they stop being choosy and have a go | §7 |
| `call.tight` | 0 | Share of the usual slack (`shape.sag`, `shape.fold`) the other side gets off the ball | §7 |
| `call.sight` | 10 | Seconds longer he looks at the goals before a set shot | §7 |
| `call.out` | 15 | Seconds before any siren that a man with a mark stops kicking it at all | §7 |
| `call.home` | 30 | Men whose spot is this far from their own goal or nearer stay on their man instead of running on | §7 |
| `call.front` | 5 | **Extra back**: metres in front of their best tall he plants himself | §7 |
| `call.jump` | 0.1 | Seconds before he is off after a kick into the 50. The man on the target of a side going long is as quick: everybody knows where it is going | §7 |
| `call.deep` | 50 | Metres from his own goal one has to be coming down for him to go up for it, whoever it is for | §7 |
| `call.wall` | 2 | How many more men he is worth in a pack, in `mark.extraDefender`. The man he left is worth the same to them at the other end, which is the price | §7 |
| `call.cut` | 45 | Percentage points of spoils a free man in front marks instead, since nobody is holding him: the man sent back, the one he left, and the spare defender sent to the target of Go long | §7 |
| `call.cover` | 0.35 | With him behind them, the share of their usual slack the other defenders give their men | §7 |
| `suits.lead` | 24 | **The light on a call button** (`board.ts`; the sim never reads these). Points up at most for Extra back and Slow it down | §7 |
| `suits.extra` | 300 | Seconds to go that Extra back is lit from, with a lead, until `suits.slow` | §7 |
| `suits.slow` | 240 | … and Slow it down | §7 |
| `suits.edge` | 12 | Aerial our best tall must have over his man for Go long | §7 |
| `suits.tall` | 10 | Aerial theirs must have over ours for Extra back before that … | §7 |
| `suits.marks` | 1 | … and marks he has taken inside the 50 in the last `suits.since` seconds | §7 |
| `suits.since` | 90 | Seconds back that counts | §7 |
| `suits.run` | 2 | … or goals in a row they have kicked | §7 |
| `entry.alone` | 21 | **What the buttons quote** (`entryMarks`; the sim never reads these). Of the kicks into the 50 meant for a tall, % he marks on his own … | count |
| `entry.missed` | 45 | … and % that are never a contest. The rest go by the marking table | count |
| `entry.longAlone` | 15 | The first of those with Go long on | count |
| `entry.longMissed` | 36 | The second | count |
| `entry.sent` | 47 | % of them the spare man they send is in the pack for | count |
| `entry.wallAlone` | 6 | The first with Extra back on | count |
| `entry.wallMissed` | 35 | The second | count |
| `entry.there` | 60 | % of them the extra man is in the pack for | count |

## Readings, 31 December 2026

Four quarters of 2:00. **Even sides**, 400 matches (`npm run aussie -- --seeds 400`, in four blocks from 1). A match is 8:00 on the clock and 9.9 minutes
from the first bounce until they go in, with the breaks walked through; **Start** saves up to 14 seconds of each. In it there are 63 kicks, 39 handballs,
38 marks (7.4 contested, 1.3 big grabs), 9.3 spoils, 35 tackles, 2.4 ball-ups, 6.5 goals, 5.4 behinds and 5.7 balls out, 2.3 of them on the
full. Each side scores 22.1 points, and the four quarters are worth 10.6, 11.5, 10.9 and 11.2 between them: neither end and no quarter is
the better one. The longest wait for a goal is about 190 seconds in the middle match and 290 in one of ten.

Against the [targets](aussie-rules-live-match.md#a2-as-built-31-december-2026): goals are 54% of scoring shots, 49% of shots come from a
turnover, 2.3% are drawn and 51% finish within two goals, all in their bands. Scoring shots (5.9 a side), points and marks are under theirs. Free
kicks (2.2) wait for A3.

| Does it look right | A1 | Now | Aim |
|---|---|---|---|
| Glued pairs | 24% | 23% | under 25% |
| Gap from an attacker to his man | 5.7 m | 5.7 m | 4.2 to 6 m |
| Heap | 0.1% | 0.1% | none |
| Control to disposal, middle value | 1.2 s | 1.2 s | 1.2 to 1.6 s |
| Kicks to handballs | 2.0 | 1.9 | 1.5 to 2.0 |
| Contested share of marks | 22% | 20% | 15 to 22% |
| Spoils for each contested mark | 1.03 | 1.26 | over 1 |
| Kicks that go backward | 4% | 3% | few |

**A 20-point rating gap** (`--gap 20`: one side 70 at everything and the other 50), 200 matches: 55.4 points to 5.7, and the better side won 99.5% of them.
The target is 70 to 75%. This is the first time it has been measured, and **nothing has been done about it yet**.

**The swing**, Walsh forward and Hogan back before the first bounce, Coolibah Flat against Mallee Towers, 300 matches (100 from 1, 1001 and 2001):

| A match | Without | With | Change (95%) |
|---|---|---|---|
| Our kicks into the 50 meant for the full forward | 5.11 | 6.39 | +1.28 ± 0.31 |
| … and marked by us | 1.49 | 2.85 | +1.35 ± 0.22 |
| Their kicks to their full forward, marked by them | 0.79 | 1.41 | +0.62 ± 0.16 |
| Points for | 23.9 | 29.3 | +5.4 ± 1.8 |
| Points against | 19.7 | 23.4 | +3.7 ± 1.6 |
| Margin | +4.2 | +5.9 | +1.7 ± 2.6 |

Points for and points against rise in all three blocks, as they did in A1. Still a gamble and not a free upgrade.

**The calls, made about twice as strong.** Leon's choice on 30 December: "about twice as strong, so coaching feels like it matters", and a bad call
hurts more too. All of it is what the men do. Before and after on the same fresh seeds, 95%, change against no call:

| Call | When | Before | Now |
|---|---|---|---|
| **Go long**, all match | A tall with 23 over his man (1500 matches each) | +2.2 ± 1.1 points | **+5.5 ± 1.2** |
| | A tall 9 under (1500) | −2.3 ± 1.2 points | **−4.8 ± 1.1** |
| **Slow it down** | 1 to 24 up, 240 s to go | +2.3 ± 1.0 wins in 100 | **+4.3 ± 0.9** |
| | 1 to 24 up, 100 s to go | +3.0 ± 0.7 | **+4.5 ± 0.6** |
| | 1 to 24 down, 240 s to go | −3.3 ± 1.0 | **−6.4 ± 0.9** |
| **Extra back** | "He's hot", a tall with 18 (251 moments) | +0.2 ± 1.3 points | **+1.4 ± 1.4** |
| | "He's hot", a tall with 23 (275 moments) | +0.2 ± 1.3 points | **+1.5 ± 1.3** |
| | 1 to 24 up, 240 s to go | +3.3 ± 1.0 wins in 100 | +3.2 ± 1.0 |
| | 1 to 24 up, 100 s to go | +1.4 ± 0.7 | **+2.4 ± 0.7** |
| | 1 to 24 down, 240 s to go | −0.5 ± 1.0 | **−4.0 ± 1.0** |

- With a lead the 240 s and 100 s rows are 12,000 readings of level sides; the two counts of Go long are on different seeds (`call.tell` was brought down from 4 to 3 between them).
- **Extra back is no stronger to protect a lead with four or five minutes left**, though it costs more. A version whose spare man at the other end was
  slower off the mark did double it (+6.2 ± 0.8), but it also won 6.9 ± 2.2 more in 100 left on all match with level sides, which is a free upgrade and not a call. It was put back.
- All match with level sides nothing pays: Go long −1.5 ± 0.7 points, Slow it down −0.7 ± 0.6, Extra back −0.2 ± 0.6.
- Following every light in Coolibah Flat v Mallee Towers is worth nothing that can be measured (−0.7 ± 1.1 points a match over 1000, and −0.9 ± 1.1 before). "Stop them" (`suits.run`) still does not pay.
- The numbers under 30 December below are from the one-quarter match and the weaker calls.

What the buttons say against the ground, 400 to 500 matches:

| Aerial over his man | Go long | Button | Extra back | Button |
|---|---|---|---|---|
| 23 | 46% | 47% | 25% | 20% |
| 18 | 47% | 45% | 21% | 20% |
| 3 | 33% | 31% | | |
| 0 | 27% | 28% | 13% | 14% |
| −9 | 23% | 20% | 13% | 12% |

## Readings, 30 December 2026

**These are A1's**, in one quarter of 6:55, before the [quarters](#readings-31-december-2026). The right magnets and the long counts for the three calls
have not been taken again.

**Even sides**, 300 matches (`npm run aussie -- --seeds 300`). A match is 6:55 on the clock and 7.8 minutes to watch. In it there
are 57 kicks, 35 handballs, 34 marks (6.7 contested, 1.8 big grabs), 8.3 spoils, 28 tackles, 6.5 goals, 4.2 behinds and 5.2 balls
out, 2.1 of them on the full. Each side scores 21.5 points. The longest wait for a goal is 143 seconds in the middle match and
220 in one of ten.

**Does it look right.** The same command prints these, from the first 40 matches.

| Reading | First build | Now | Aim |
|---|---|---|---|
| Glued: pairs away from the ball within 3 m of each other | 81% | 24% | under 25% |
| Gap from an attacker to his man | 2.6 m | 5.7 m | 4.2 to 6 m |
| Heap: six or more within 3.5 m of the ball, share of play | 2.3% | 0.1% | none |
| Control to disposal, middle value | 0.75 s | 1.2 s | 1.2 to 1.6 s |
| Kicks to handballs | 2.5 | 2.0 | 1.5 to 2.0 |
| Contested share of marks | 33% | 22% | 15 to 22% |
| Spoils for each contested mark | 0.8 | 1.03 | over 1 |
| Kicks that go backward | 20% | 4% | few |
| … straight back to the man who kicked it | 5.4% | under 0.1% | none |

**What a crowd would groan at**, Coolibah Flat against Mallee Towers. "Second build" is seven passages with a 75 second limit, over 20 matches; now is over 60.

| Reading | Second build | Now | Aim |
|---|---|---|---|
| Goals a match | 3.9 | 6.6 | 6 to 8 |
| Longest wait for a goal, middle match | 235 s | 142 s | short |
| Whistles for no reason a match | 1.9 | 0 | none |
| Two men handballing to each other three times or more, a match | 0.60 | 0.00 | none |
| Kicks through a man standing in the way | 4.6% | 2.2% | few |
| Kick-ins the other side scores from before it is cleared | 37% | 23% | 15 to 20% |

### The swing

Walsh, the star key defender, swaps with Hogan, the full forward, before the first bounce, Coolibah Flat against Mallee Towers. 450
matches, each played with and without the swap on the same seed (three blocks of 150, from 1, 1001 and 2001):

| A match | Without | With | Change (95%) |
|---|---|---|---|
| Our kicks into the 50 meant for the full forward | 4.81 | 5.81 | +1.00 ± 0.25 |
| … and marked by us | 1.44 | 2.37 | +0.92 ± 0.16 |
| Their kicks to their full forward, marked by them | 0.75 | 1.24 | +0.49 ± 0.12 |
| Points for | 22.0 | 25.9 | +3.9 ± 1.4 |
| Points against | 18.5 | 21.2 | +2.8 ± 1.4 |
| Margin | +3.5 | +4.7 | +1.2 ± 2.1 |

Points for and points against each rise in all three blocks. The margin is +0.7, +2.1 and +0.6 in the three: a gamble for a side that
needs goals, not a free upgrade.

Two things hide the price, and both will come back if they are undone:

- **A match that is counted in goals**, or stopped at each one, takes away one of their chances for every extra goal of ours. It runs on a clock.
- **Every defender reading the play equally well** leaves their full forward with only the shots his mates would have had. That is what
  `shape.read` is for.

### The right magnets

Every side runs out with two or three pairs of men on each other's spots, and putting them right is the bargain on the board.
Margin a match, 95%, the pairs put right before the first bounce against the same seeds left alone:

| Match | Put right | Matches | Margin |
|---|---|---|---|
| Coolibah Flat v Mallee Towers | two pairs | 480 | +3.8 ± 1.9 |
| Mallee Towers v Coolibah Flat | two pairs | 220 | +6.2 ± 2.9 |
| Bay Sprinters v Mallee Towers | two pairs | 221 | +7.3 ± 2.9 |
| Foundry West | all three | 227 | +10.8 ± 2.4 |

One pair alone is often inside the noise: Doolan and Mercer +1.4 ± 1.9, Bishop and Nolan +1.8 ± 1.9.

### The three calls

Same seeds with and without, home side calling, 95%. **All match** is from the first bounce and made again whenever it runs out:

| Call | Match | His Aerial over his man | Matches | For | Against | Margin | Won |
|---|---|---|---|---|---|---|---|
| **Go long** | Mallee Towers v Coolibah Flat | 23 | 1002 | +2.8 | −0.5 | **+3.3 ± 1.4** | **+8.1 ± 4.2** |
| | Coolibah Flat v Mallee Towers | 3 | 402 | +0.8 | +0.9 | 0.0 ± 2.2 | −1.2 ± 6.9 |
| | Level sides | 0 | 600 | −0.9 | +0.9 | −1.8 ± 1.7 | −4.8 ± 5.4 |
| | Bay Sprinters v Foundry West | −9 | 1002 | −1.5 | +0.8 | **−2.2 ± 1.3** | −7.5 ± 4.2 |
| **Extra back** | Bay Sprinters v Foundry West | 18 | 1002 | −2.3 | −3.7 | +1.4 ± 1.2 | |
| | Coolibah Flat v Mallee Towers | 23 | 402 | −2.3 | −2.9 | +0.5 ± 2.1 | +1.4 ± 6.6 |
| | Level sides | 0 | 600 | −3.9 | −4.3 | +0.4 ± 1.7 | +1.2 ± 5.6 |
| **Slow it down** | Level sides | | 402 | −6.7 | −6.4 | −0.3 ± 1.9 | −1.1 ± 6.7 |

For Extra back the Aerial is their tall's.

**With a lead or without one.** Level sides unless it says otherwise. Each moment is played out five times with the call and five without:

| Call | The score | To go | Moments | Margin | Won |
|---|---|---|---|---|---|
| **Extra back** | 1 to 24 up | 240 s | 1101 | +0.4 ± 0.4 | **+3.7 ± 1.5** |
| | 1 to 24 down | 240 s | 401 | +0.7 ± 0.7 | +1.8 ± 2.6 |
| | Level to 5 down, a tall with 18 or 23 over his man | 300 s | 526 | 0.0 ± 0.6 | +0.2 ± 2.4 |
| | 6 to 24 down, a tall with 18 | 300 s | 259 | −0.2 ± 0.9 | −3.0 ± 2.8 |
| **Slow it down** | 1 to 24 up | 240 s | 1101 | 0.0 ± 0.4 | **+2.6 ± 1.5** |
| | 1 to 24 down | 240 s | 401 | −0.2 ± 0.6 | **−3.5 ± 2.6** |
| **Go long** | 6 to 24 down, a tall with 3 | 300 s | 201 | −0.1 ± 1.1 | −1.2 ± 3.9 |

Slow it down took several goes, and its settings were picked on the first 281 of those moments. The other 820 alone give +2.8 ± 1.7. An earlier
version kept to the last 90 seconds with a lead of 1 to 7 gained nothing that could be measured (+0.9 ± 3.1).

What that says, and where the button lights up (`suits.*`):

- **Go long is about the man.** It pays when our tall has it over his, does nothing much for a few points over and costs with nothing. It is lit from
  12 up. Behind on the scoreboard with no such man it is worth nothing (−0.1 ± 1.1 a match), so it is not lit for that.
- **Extra back is for a lead, and for a tall who is hurting us.** Both sides score less, theirs more so. Lit with a lead from five minutes
  to go until Slow it down takes over at four: only one can be on, and the counts above cannot tell the two apart. Before that it says "he's hot" or "stop them" when a tall with 10 or more over his man has marked one in there lately, or they have kicked the last two. That second light rests
  on the all-match reading against Foundry West alone, and a fresh count for Coolibah Flat v Mallee Towers found nothing in it (331 moments,
  −0.6 ± 0.9 a match), so the button says what is happening and not that it suits. Late on without a lead he wins nothing back, so it goes out.
- **Slow it down is for a lead and nothing else.** It takes as much off our score as off theirs, so what it buys is the clock. The gain with a lead
  held up on fresh seeds (670 moments, +3.9 ± 2.0 matches won in a hundred). The cost without one did not (−0.8 ± 2.3). Lit with a lead in the last four minutes.

**The buttons quote the ground.** Of the kicks into the 50 meant for that forward, how many he marks: counted over 400 matches, and what
`entryMarks` says. `npm run aussie -- --home mallee --away local --call long` prints both.

| Aerial over his man | No call | Button | Go long | Button | Extra back | Button |
|---|---|---|---|---|---|---|
| 23 | 42% | 42% | 49% | 51% | 24% | 20% |
| 18 | 43% | 41% | | | 19% | 20% |
| 3 | 34 to 40% | 37% | 36% | 37% | 17% | 15% |
| 0 | 33 to 36% | 36% | 33% | 34% | 11% | 14% |
| −9 | 31% | 34% | 29% | 27% | | |

The man sent back is in the pack for 62 to 77% of them. The first kick into the 50 after Go long comes in 30 to 36 seconds in the middle match, against 34 to 44
without it, and the target is on his way to the square at once.
