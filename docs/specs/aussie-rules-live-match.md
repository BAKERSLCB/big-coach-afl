# Aussie rules: live match design

**31 December 2026 · A1 and A2 are built and wait for Leon's phone check. A match is four quarters of 2:00 with a change of ends at every break, and ball-ups. Two of the [§9 targets](#9-balance-targets) are a way off: points are under their band, and [a 20-point rating gap decides nearly every match](#a2-as-built-31-december-2026). Of A3, only the free kick for out on the full. The three calls (Go long, Slow it down, Extra back) are in the lab ahead of A5.** On 29 December Leon asked for the repository and a start, which lifts the launch hold for Aussie rules only.

**26 December 2026 · Revised design.** Leon chose twelve a side on 25 December. Every
number is a starting point until its slice is signed off in the match lab; the ones about the real
game are from general knowledge and have not been looked up. Slice A2 measures the first of them.

[Whole-game plan](../plans/aussie-rules-whole-game.md) · [Contest limits and tests](../plans/2026-12-three-sport-careers.md#contests-and-balance) ·
[The three-sport plan](../plans/2026-12-three-sport-forks.md) ·
[Basketball's match design](basketball-live-match.md) ·
[Rugby league rules](BAK-208-match-rules-and-skills.md)

## 1. What makes it Aussie rules

1. **The mark.** A long kick, a pack of players, and somebody going up over the top. It is the
   picture people have of the game.
2. **No offside.** Players are everywhere, and every player has an opponent.
3. **Shots at goal from a set kick,** with six points or one hanging on it.
4. **It never stops for long.** Possession changes hands in seconds.

Under the surface it is closer to basketball than to rugby league: a side moves the ball through
players who are being guarded, then takes a shot whose chance depends on distance and pressure. So
the sim follows basketball's structure and borrows rugby league's tackling, kicking and grass.

## 2. Format

| | Rule | Why |
|---|---|---|
| Players | 12 a side, bench of 4: four back, four in the middle, four forward | 24 on the ground against rugby league's 18 |
| Ground | An oval about 100 m by 76 m, four posts at each end | See below |
| Length | Four quarters of 2:00 | O1, decided with A2 |
| Clock | Stops from a goal to the next centre bounce | |
| Ends | The sides change at quarter time, half time and three-quarter time. The home side kicks to the right in the first and third | |
| Points | Goal 6, behind 1. Shown as goals, behinds and total: 5.3 (33) | |
| Contact | Full tackling | [AFL Nines](https://play.afl/sites/default/files/2026-08/AFL%20Nines%20Rules%20-%20Adult%202026.pdf), the social small-sided game, is a separate non-tackling format |
| Level at full time | League round: a draw. Final: extra time, two halves of 1:00, then next score wins | Draws are part of the game |

**Ground size is arithmetic.** Rugby league here plays 18 players on 60 m by 68 m, about 227 m² each,
and that reads on a phone. An oval of 100 by 76 is about 5,970 m², or 249 m² each for 24. A full
ground is roughly 160 m long, so distances shrink to about five eighths: the 50 m arc is drawn at 31 m
and still called the 50, as rugby league's field squeezes its marked lines today.

**Left out of v1:** the stand rule's exact wording, the six-six-six starting rule by name (starting
positions do the job), reports and suspensions, and score reviews.

## 3. Players

### 3.1 Positions

Seven positions in three groups. Twelve separate names would be more faithful and make recruiting
twelve players a chore.

| Position | On the ground | Group |
|---|---|---|
| Key defender | 2 | Talls |
| Small defender | 2 | Smalls |
| Ruck | 1 | Talls |
| Midfielder | 2 | Runners |
| Wing | 1 | Runners |
| Small forward | 2 | Smalls |
| Key forward | 2 | Talls |

| Group | Shown stats |
|---|---|
| Talls | Strength, Handling, Kicking, Footy IQ |
| Runners | Stamina, Speed, Handling, Kicking |
| Smalls | Speed, Handling, Kicking, Footy IQ |

Rugby league's nine positions do not map onto these, so the fixed player catalogue is rebuilt by its
script, as basketball's was.

### 3.2 Stats and height

All six stats keep their names. Handling covers marking and handballs.

**Height is added,** as basketball did: a fixed number in centimetres, never trained. It counts in
marking contests and at the ruck. Starting bands: ruck 196–208, key players 190–201, everybody else
173–191.

**The two hidden stats start at 35 to 50, not 10 to 25.** Basketball measured this: at 10 to 25 its
starters tired too fast and its turnovers and close games fell outside their bands. Here it would
leave talls with almost no Speed on the biggest ground of any of the games.

| Rating (worked out, not stored) | Made from | Used for |
|---|---|---|
| Aerial | (Handling + Strength) / 2, plus height | Contested marks, spoils |
| Ruck | (Strength + Footy IQ) / 2, plus height | Bounces and throw-ins |
| Ground ball | (Speed + Handling) / 2 | Picking up a loose ball in traffic |
| Delivery | (Kicking + Footy IQ) / 2 | Hitting a target by foot |
| Pressure | (Speed + Strength) / 2 | Tackling and closing down |

## 4. How play flows

```
centre bounce → ruck contest → loose ball → clearance
  → chain: kick to a target · handball · run and bounce
      → mark  → play on, or go back and take the kick
      → spoil → loose ball → ground-ball contest
      → tackled → handball away | ball spills | holding the ball | ball-up
  → inside 50 → shot: set shot · on the run · snap
      → goal   → centre bounce
      → behind → kick-in from the goal square
      → miss   → out of bounds or play on
out of bounds → throw-in → ruck contest
```

**Everyone has a job every tick,** as in basketball: with the ball, leading for it, holding a spot,
guarding an opponent, or dropping back to help. Defenders have an opponent and a zone. How far they
leave the opponent to help is the defence plan.

**Leading** is what makes it look right. A forward sprints at the kicker, his opponent chases a step
behind, and the kick goes to the space in front of him.

## 5. Contests

Same recipe as every other contest. Baselines are for equal 60-rated players of equal height with
fresh legs.

### 5.1 The kick to a teammate

| Kick | On target |
|---|---|
| Short (under 12 m) | 90% |
| Medium (12 to 20 m) | 76% |
| Long (20 to 32 m) | 60% |

Pressure on the kicker takes 15 points off, and each point of Delivery from 60 adds or takes 0.4. A
kick on target to a player clear by 2.5 m or more (2 m as built) is a mark 92% of the time. Anything else is a contest.

### Short play and boundaries

Proposed house distances for the shortened oval. A mark requires an untouched kick travelling at least 10 m in the air. Evaluate that before awarding a mark, even on a clean reception. An ineligible catch stays live. A clean mark can be played on immediately or taken as a protected kick. At 10 m of continuous carrying require a bounce. Start with 95% control in space and 80% under pressure. A failed bounce spills, overrunning without bouncing gives a free. Use the same distance scale in coaching hints.

A handball reaches a free teammate within 6 m 92% of the time, otherwise 78% up to 12 m. Take 15 points off under pressure and add 0.4 points per Handling point above 60, subtract below. A failed pass goes to an intervening defender if present, otherwise loose. A tackle's successful disposal uses this table with pressure once. Prior opportunity means a clear disposal window after gaining control. Without it move the holding row to a ball-up. Only apply the run-down penalty after prior opportunity.

Use an oval boundary with a short straight goal mouth at each end. Project the same crossing point for simulation, camera and minimap. Out on the full from a kick gives a free at the exit. A normal exit means throw-in. A kick touched through the centre or hitting a central post is a behind. Treat contact with an outer post as a boundary exit. Allow a rushed behind under immediate pressure, otherwise a free to the attack. Award the final mark or free taken before the siren one direct shot. A kick in flight can score. End on a new disposal or stopped ball. After extra time, limit next-score play to two minutes, then advance the higher seed if level. These are proposed simplifications.

### 5.2 The marking contest

One forward, one defender, a kick that hangs.

| Result | Baseline |
|---|---|
| Attacker marks | 30% |
| Defender marks | 20% |
| Spoiled; loose ball | 34% |
| Dropped; loose ball | 9% |
| Free kick, either way | 7% |

As built the first four are 26, 13, 45 and 9, shared out to 100 until free kicks arrive: see
[Decided while building](#decided-while-building).

Moved by Aerial, by who has the front spot, and by a running start. For Aerial and Ruck start with half a rating point per centimetre relative to 190 cm, capped at ±6. Move one percentage point per two points of rating advantage between the competitors, up to ten in a mark and 25 at a ruck. Apply shared probability bounds to crowded packs, deliveries and shots. Each extra defender takes 9
points from the attacker's mark; each extra attacker adds 6 and makes the loose ball more likely to
be his side's.

**The big grab:** when the winner comes from behind with a run-up, he goes up over the player in
front. It is the match's dunk: slow motion, crowd, and a still for the full-time report.

### 5.3 The loose ball

The nearest two or three race to the ball. For a pair, give each player a 50% starting chance, ten percentage points per metre closer and half a point per Ground ball rating advantage, with the skill shift capped at ±15 points. Clamp to 0–100%. The opponent gets the remainder.

For three players calculate each player's mean chance against the other two. Divide each mean by the sum of the three means (always 1.5), then make one seeded draw in stable ID order. Equal players at 1.0, 1.1 and 1.2 m get 34⅓%, 33⅓% and 32⅓%. At equal distances and skill each gets one third. Reordering the input cannot change the winner and moving a player closer cannot reduce his chance. The winner is under pressure at once.

### 5.4 The tackle

| Result | Baseline |
|---|---|
| Handballs away in time | 40% |
| Ball spills loose | 22% |
| Holding the ball: free kick to the tackler | 14% |
| Ball-up | 12% |
| Breaks the tackle | 12% |

As built there are two steps. A tackler who can reach the man lunges, and a lunge is seen coming for 0.2 seconds. It misses
12% of the time and leaves him on the grass. One that lands is handballed away, spilled or locked up: when he cannot get it
away, 10% of the time nobody can get it out, and 12 more for each other man within three metres. He is held 1.2 seconds, so it is
seen, and the umpire throws it up there between the rucks. Holding the ball is A3.

A player who has just picked it up is safer from holding the ball. One who has run and been caught
from behind is not: +20 points to that row.

### 5.5 The ruck

At bounces and throw-ins, Ruck against Ruck decides who taps it (50/50 when even, moved up to 25
points). The winning tap goes to a midfielder of his choice 60% of the time and spills otherwise. A
dominant ruck is felt as clean clearances.

### 5.6 The shot

| From | Straight in front, set shot |
|---|---|
| Inside 12 m | 88% goal |
| 12 to 20 m | 70% |
| 20 to 31 m | 50% |
| Beyond the arc | 28% |

- **Angle** takes up to 30 points off, near the boundary.
- **On the run** −12. **Snap under pressure** −20.
- **Kicking** ±0.5 for each point from 60. Tired legs take points off the long ones first.
- **As built** the chance falls in a straight line from 92% on top of the goals through 87, 73 and 42 at the ranges above, angle takes up
  to 24 off, on the run costs 7 and a snap 14. At the first numbers a match had fewer than four goals in it.
- **A miss** is a behind 75% of the time. Otherwise it falls short, or goes out of bounds on the full.

Six points or one is the drama of the sport, so set shots get the full routine: the walk back, the
hush, the run-up. Highlights always stop for one in the last two minutes of a close game.

## 6. Tactics

| With the ball | What changes | Costs |
|---|---|---|
| **Long and direct** | Kicks long to the key forwards | Lives on winning marks |
| **Balanced** | The reference | |
| **Keep it** | Short kicks to free players; waits for a gap | Slow; the defence gets set |
| **Run and carry** | Handballs and overlap running | Legs; caught holding the ball |
| **Through the middle** | Takes the straight, risky line | A turnover there is a shot the other way |

| Without the ball | What changes | Costs |
|---|---|---|
| **One on one** | Everybody stays with an opponent | No help in the air |
| **Press** | The whole side squeezes up the ground | Space behind for a long kick |
| **Drop back** | Extra players behind the ball | Few forwards to kick to when you win it |

**Starting counter matrix.** A plus means the side with the ball gains.

| | One on one | Press | Drop back |
|---|---|---|---|
| Long and direct | 0 | + | − |
| Keep it | 0 | − | + |
| Run and carry | + | − | 0 |
| Through the middle | − | + | 0 |

Same acceptance test as the other games: a counter is worth 4 to 6 points of win share, and no plan
averages above 53% across a round-robin of all fifteen.

## 7. Coaching

**The magnet board is the coach's tool, and the reason this game could stand out.** At any time the
coach can queue a swap of two players' spots: throw a key defender forward, move a tired midfielder to a
pocket. Drag or tap twice, preview and confirm for the next stoppage. Follow the [board rules](../plans/aussie-rules-whole-game.md#one-board-from-selection-to-the-siren). Each player keeps the same position-fit rule the lineup
uses today, so a defender in the goal square is worth less, but tall is tall.

| Call | Effect |
|---|---|
| **Swing him** | The magnet board: swap two players |
| **Tag him** | One player shadows a chosen opponent and gives up his own attack |
| **Go long** | The next three entries go to the key forwards |
| **Slow it down** | Keep the ball; wind the clock |
| **Extra man back** | Protect a lead |
| **Fresh legs** | Bring a runner on now |

**Three of these are in the lab now,** ahead of A5 and the rest of the coach: Go long, Slow it down and Extra back. One at a time, on from the
next tick and not the next stoppage, and tapped again to drop. They go in the same list as swaps, so a link carries them and the
same seed with the same list is the same match.

| Call | What the men do | What it buys | What it costs |
|---|---|---|---|
| **Go long** | The key forward with the most on his man runs for the goal square at once, and the next three kicks into the 50 look for him first, from further out. The other forwards keep 30 m from goal to leave him the room. Everybody knows it: what he has on his man counts for more, and their spare defender goes and stands in front of him | Goals, when he beats his man in the air | Nobody short is free. Against a man as good as he is, they mark it and it comes back out |
| **Slow it down** | Until it is within 50 m of goal, a man with a mark waits fifteen seconds or more and finds somebody he is sure of. Short leads, truer kicks, a long look before a set shot, the men at the back stay home and nobody gives his man room. With fifteen seconds to a siren he keeps it | The clock, and fewer shots at our end | Shots at theirs |
| **Extra back** | One named small forward stands in front of their most dangerous tall and goes up for anything that comes in, with nobody holding him. The rest play closer to their men with him behind them | Fewer marks and goals against | A target at our end. The man he left is free to do the same to us |

**Quarter breaks** let the coach change the plan and say one thing to the group. As built the match waits for him at each: the card has
the score by quarters, which way his side kicks next and the magnet board, and swaps made there happen at once, as many as he likes.
A call that was on stays on. Something to say to the group is A6.

**Set plays,** up to three as now: two centre-bounce plays, two kick-in plays, two for a set shot out
of range.

**Interchange** is unlimited, from a bench of four. Legs run the rotation, with the same three presets as now.

## 8. Traits

Every rugby league trait still means something here, and one of them, Don't Argue, is already the
usual word for fending off a tackler. Two change their job: Offload King becomes quick handballs out of a tackle, and
Poacher becomes the intercept mark. New ones:

| Trait | Fires when |
|---|---|
| **Big Grab** | A contested mark from behind |
| **Dead Eye** | A set shot |
| **Crumber** | A loose ball at the foot of a pack |
| **Tap King** | A ruck contest |
| **Shadow** | Tagging an opponent |

## 9. Balance targets

For 60 v 60, Balanced against One on one, four 2:00 quarters. The counts were guesses. [A2 measured them](#a2-as-built-31-december-2026).

| Measure | Band |
|---|---|
| Scoring shots, each side | 7–10 |
| Goals, share of scoring shots | 50–60% |
| Points, each side | 26–42 |
| Marks, both sides | 40–60 |
| Contested marks, both sides | 6–12 |
| Big grabs, both sides | 0.5–1.5 |
| Tackles, both sides | 25–40 |
| Free kicks, both sides | 4–8 |
| Shots from a turnover | 35–55% |
| Draws, even sides | 1–4% |
| Final margin under two goals, even sides | 45–60% of matches |
| Stronger side wins at a 20-point rating gap | 70–75% |

## 10. How it is shown

**Following the ball is the risk that could sink this.** 24 players on a ground about half as big again
as rugby league's, with kicks that cross a third of it.

- The camera frames the ball and the likely target together. In play it never zooms: the men stay one size, and
  what will not fit is left out, least important first.
- **A set shot has one picture, and it stands still:** the kicker from where he turns round to his mark, both big posts
  and the ball's whole way between them, with the card in a corner none of that is in. From near in it is the usual size. From too far out
  for them all to fit, which goes by the phone and the angle but is most shots from 45 m, the picture eases back until they do.
  That is the one time it changes size. See [the long set shot](#the-long-set-shot).
- A ring marks where the kick will land, as it does for bombs today.
- Only players within about 25 m of the ball are drawn in full detail. The rest are simpler, which
  also protects the frame rate with a third more players on.
- A small oval in the corner shows all 24 as dots.
- Pop-ups: MARK!, BIG GRAB!, HOLDING THE BALL!, GOAL!, BEHIND.

**If A1 does not read,** test camera framing, stronger contrast, landing cues and simpler far-off players. Keep twelve a side unless Leon reopens the decision.

### The long set shot

Decided 31 December 2026. Until then a shot from 50 m left the goals out while he lined it up: the picture went over to have
a look at them and came back.

| | |
|---|---|
| When it eases back | 0.9 seconds after the mark, over 1.3, so it is still before he turns to look. A big word over him has gone by the time it is most of the way |
| How far | No further than it has to. Canvas px to an art px, from the usual 2 on a phone: 1.5, 1.25, 1, 0.85, 0.7, and at the last as far as there is ground painted |
| How often | At 844 × 390 on a sharp screen, a little under half of all set shots, and seven in ten of the ones from 45 m and more. On a screen with two canvas px to a CSS px, one in five to one in seven |
| While he lines up and kicks | Dead still, for the 10 seconds more that Slow it down gives him as well. It moves again only for a ball going wide of it, or to keep him in as he follows through |
| When it eases in | 0.6 seconds after the ball is through or wide, over 1.2, on whatever play or the goal wants. If somebody marks it short, at once |
| At a siren | He has his kick, in the same picture, and the big word for it keeps off him, the goals and his card. Then the one underneath goes to the middle for the break, and this one lets go of it |
| Reduced motion | A cut there and a cut back |
| What is not in it | A kick for goal on the run. There is no telling it is coming, so the picture would have to jump back as it left the boot, in the middle of play |

Shown smaller than it was painted, the art is averaged and not skipped through, so nothing shimmers; while the size is changing the ground is as well. A phone held
upright sees taller than the ground was painted, so there is more paddock over the top and under the foot of it now: 1840 × 1440 art px
where it was 1840 × 920. The numbers are in `view/shotPicture.ts` and `view/camera.ts`; `tests/match/aussie/shotPicture.test.ts` holds the kicker
and the big posts in the picture for every set shot of twelve matches on twelve screens.

## 11. Code

A new folder, `src/match/aussie/`, with its lab at `/#aussielab` and Flag codes starting `aussie1`.
State plus phase modules, as basketball.

| Source | What comes across |
|---|---|
| Shared match core | Engine, bodies, steering, kick flights, knobs, lab control, balance run loop |
| Basketball | The structure, jobs off the ball, `exact.ts`, height, minutes and rotation |
| Rugby league | Tackle and catch poses, kick poses, the high-ball contest and landing ring, weather, grass, crowd, officials' travel |
| New | The oval and its stands, four posts, leading, marking packs, ruck leaps, spoils, handballs, bouncing on the run, goal and boundary umpires, sleeveless guernseys |

The stadium art assumes a rectangle, so the ground is the largest single piece of new art.

## 12. Delivery

**A1 as built, 29 December 2026.** Open `/#aussielab`. Every number is in the
[tuning reference](aussie-rules-tuning.md), with the readings.

| Part of "done when" | Where it stands |
|---|---|
| Who has the ball and where it is going, bounce after bounce | **Open. Leon's to answer on a phone** |
| The swap's benefit and its risk | Measured. Swinging the star defender forward is worth about 3.9 points a match and costs about 2.8, or 5.4 and 3.7 over four quarters ([readings](aussie-rules-tuning.md#the-swing)) |
| Frame times | Measured on the first build in headless Chromium at 844 × 390 with the CPU slowed four times: drawing a frame takes 0.7 ms typically, 7.5 ms at the 95th percentile and 20 ms at worst over 25 seconds of play. The crowd, umpires and new men came after that, so take it again. **Not measured on a phone** |

What A1 leaves out, on purpose:

- It was one quarter of 6:55, with no breaks, ball-ups or change of ends. Those are [in now](#a2-as-built-31-december-2026).
- Out on the full is the only free kick. The other frees and holding the ball are A3.
- Nobody tires and there is no bench (A4). A carry is capped at 18 m, with a running bounce every 9.
- The rival never swaps back (A6). The magnet board came forward from A6 because the go or no-go needs it.
- The lab shares a moment by link, which carries the swaps. A Flag code opens too, but holds no swaps.

Sleeveless guernseys, the umpires, the crowd, the sound and the two in the commentary box came forward from A9, because
the go or no-go is about watching it.

### A2 as built, 31 December 2026

**O1 is decided: four quarters of 2:00.** It is what this page recommended, it is the length the targets were written for, and a match takes
about nine minutes to watch with the breaks cut short. `match.quarter` and `match.quarters` change it. If Leon finds it short on the phone,
2:30 is one knob.

| Part of "done when" | Where it stands |
|---|---|
| A headless match finishes | Four sirens, scores that add up by quarter, and a draw when it is level at the last (`tests/match/aussie/quarters.test.ts`) |
| It is deterministic | The same seed and the same swaps give the same match, from the start or from a seek back over a siren. Links and Flag codes from A1 still open, on a different match: the rules have changed under them |
| Measured against §9 | Below, 400 matches of level sides. [The rest of the readings](aussie-rules-tuning.md#readings-31-december-2026) |

| Measure | Band | A2 | |
|---|---|---|---|
| Scoring shots, each side | 7–10 | 5.9 | **Under** |
| Goals, share of scoring shots | 50–60% | 54% | In |
| Points, each side | 26–42 | 22.1 | **Under** |
| Marks, both sides | 40–60 | 37.7 | **Just under** |
| Contested marks, both sides | 6–12 | 7.4 | In |
| Big grabs, both sides | 0.5–1.5 | 1.3 | In |
| Tackles, both sides | 25–40 | 35 | In |
| Free kicks, both sides | 4–8 | 2.2 | **Under**: only out on the full pays one until A3 |
| Shots from a turnover | 35–55% | 49% | In |
| Draws, even sides | 1–4% | 2.3% | In |
| Final margin under two goals, even sides | 45–60% | 51% | In |
| Stronger side wins at a 20-point rating gap | 70–75% | 99.5% (200 matches) | **Far over** |

- **Scoring is about four points a side short.** A side is bolder going forward and shoots from a little further out than it did in A1.
  The other free kicks arrive with A3, and some of them will be shots, so the rest is left for then.
- **A better side wins too surely.** Twenty points better at everything is 55 points to 6. Nobody had measured it before. Every contest
  leans the same way and there are a lot of them, so this is a matter for how much a rating point is worth across the board. It has to be settled in A8 at the latest, and
  before the club game sets anybody a fixture.

What A2 decided:

| Decision | Why |
|---|---|
| **The break waits for the coach.** The siren is left to be a siren for 2.4 seconds, then the card comes up and the match stops until he presses Start | It is the one time in a match a coach has everybody listening |
| **They walk to the other end,** 17 seconds of it, and Start goes straight to the bounce | Nobody is put anywhere. Nobody has to watch it either |
| **From the siren on, the way they kick is the way they will kick next** | The card, the board and the men walking all agree |
| **Each siren lets one kick finish,** as the last one always has | A mark on the siren is worth the same in every quarter |
| **A ball-up is only for a man held with the ball under him,** about 2.4 a match | It has to be plain why it was called |
| **An event carries its quarter** | Which end it happened at cannot be told from the side alone any more |
| **The picture goes to the middle at a break** and leaves the ball where it lies | The next thing that happens is there |
| **[The long set shot](#the-long-set-shot) is seen whole,** with the picture eased back for it | Whether he gets there from where he is takes both of them to see |

### Decided while building

The first build of A1 was right on the scoreboard and wrong to watch. Side by side with a real match, men stood in
pairs, everybody jumped for everything and the ball was gone before you saw who had it. What changed,
and why, 30 December 2026. The numbers are in the [readings](aussie-rules-tuning.md#readings-30-december-2026).

| Decision | Why |
|---|---|
| **A defender lets his man go as the ball gets further away.** He stands off more, folds in toward the corridor, and sees what his man does a moment late. How far and how late come from the man, not from a dice roll | 81% of the pairs away from the ball were within 3 m of each other. Now 24% |
| **A side has shape with nobody told to chase.** One man spare behind the ball, one running past for the handball, the wing holding width, one man pressing the ball and one covering goal side | Without a spare man and a runner, a loose guard is only a worse guard |
| **A lead goes away from the man, and stops.** One to two seconds, then he breaks off and rests | They used to run at the ball until something happened |
| **Five in a pack.** Three up at most, one crumber in front of the drop and one behind, on their way in before it lands. Everybody else keeps 6.5 m off | That is the picture of a pack. More is a pile |
| **Marks in a pack are harder, spoils more common** (26 / 13 / 45 / 9 against the spec's 30 / 20 / 34 / 9) | Contested marks were a third of all marks and beat spoils. A fifth is about right |
| **A man looks before he kicks.** 1.2 seconds in space. He would sooner not kick to a covered man outside the 50, or backward, and never straight back to the man who found him. With nothing on, he goes long down the line | The middle control was 0.75 seconds, too short to see who had it |
| **Play stops for a score, a ball out or the siren, and nothing else.** A kick-in from the goal square after a behind, a throw-in after a ball out, a free on the line to the other side when it went out on the full, and the middle only after a goal | The second build blew it up after 75 seconds without a goal and went back to the middle. Nobody in the crowd could have said why |
| **One quarter, 6:55 on the clock, to a siren.** *Four of 2:00 since A2.* A man with a mark in range when it goes still has his kick, and a shot in the air still counts. Then five seconds of whoever won being pleased about it | A lab match is 7.8 minutes to watch, and it ends for a reason everybody knows |
| **A tackle is seen coming.** The nearest man goes at the ball carrier, a second one waits off to the side, and the grab starts a lunge away | Men ran shoulder to shoulder with nobody doing anything |
| **No kick through a man, and no handball tennis.** He looks down the line of the kick before he picks it. He does not give it straight back to the man who gave it to him, in a tackle or out of one, and after two short handballs he would sooner kick | Side by side with a real match, those were the two things that looked most like a computer |
| **A kick-in is a kick,** to a man in a set shape. No handball under the posts and nothing down the line | More than a third used to come back as a score for the other side. Still about a quarter, against an aim of 15 to 20% |
| **The bounce waits for both rucks,** and up to four team-mates get round the scorer, none of them from the middle four | One ruck used to win a tap from three metres away |
| **A forward sent back reads the play late** (`shape.read`, from Footy IQ after position fit) | Without it the rival's full forward only took shots his mates would have had, so swinging the star was nearly free |
| **Three calls come forward from the coaching slices,** and take effect at once (`call.*`) | A swap is one decision and then a wait. The coach had nothing to do in between. Each is near even or a little costly left on all match with level sides, and is judged by [when it is made](aussie-rules-tuning.md#the-three-calls) |
| **Every side runs out with two or three pairs of men on the wrong magnets** (`starts` on the sheet) | With everybody where he is best no swap was better than any other. Now there are at least three good ones for any two clubs, one with a star in it, and the board shows whose they are |
| **A man beside a dropping kick always does something:** marks it, takes it on the half volley, fumbles it or waits for the crumb | Twice a match a kick came down beside a man who had not noticed |
| **The nearest man goes for a loose ball,** and props and turns if he has overrun it | He used to run a wide circle, more than once a match |
| **Only the man on the mark stands between a set shot and the goals,** and beaten men keep two and a half metres from a goal party | You could not see the goals for defenders |
| **Swaps happen at any stoppage** | There is no reason to make the coach wait for a goal |
| **Nobody is put anywhere.** Every man goes to his place on foot, no faster than he has to | Set-ups take two to five seconds, longest after a goal, when half of them come from the goal square |

A1's reading, before there were quarters. Even sides over 300 matches: 21.5 points a side and 6.5 goals in a match of 6:55. Against the [targets](#9-balance-targets), which are for
eight minutes of play, that is about 25 points and 6 scoring shots a side, 39 marks (8 contested), 2 big grabs and 33 tackles.
Contested marks and tackles are inside their bands. Points, shots and marks are just under theirs, big grabs just over, and goals are 61% of scoring
shots against 50 to 60. [A2's](#a2-as-built-31-december-2026) replaces it.

| Slice | Builds | Done when |
|---|---|---|
| **A1** Bounce to shot | 24 players, basic swap, switches, leads, marks, loose balls, rebound and shot | On a phone, Leon can say who has the ball and where it is going from one bounce to the next score, ten times in a row. **Check frame times and identify both the benefit and risk of the swap** |
| **A2** A whole game. **Built, for Leon to watch** | Quarters, ball-ups, change of ends. Goals, behinds, kick-ins, throw-ins, the clock and the siren were in already | A headless match finishes, is deterministic, and is measured against [§9](#9-balance-targets). O1 is decided |
| **A3** Pressure | The full tackle table, holding the ball, the other free kicks. Spoils, ball-ups and out on the full are in already | Tackle and free-kick bands hold |
| **A4** Legs and bench | Fatigue, rotation, injuries | Tired runners stop getting to contests |
| **A5** Tactics | Five plans with the ball, three without, fit, counters | The counter test in [§6](#6-tactics) passes |
| **A6** The coach | Tagging, a word at the breaks, set plays, the rival coach. The magnet board, three calls and the breaks are in already | Swinging a tall forward changes where the ball goes, by the harness |
| **A7** Traits | The kept ones and the five new | Each fires by name and moves its own contest |
| **A8** Contract and balance | What the club needs back, the quick score model, the standard plan | Every band in [§9](#9-balance-targets) holds |
| **A9** Look and sound | Whatever is still missing. The big grab, umpires, siren, crowd and commentary are in already | Leon watches a full match and signs it off |

## 13. Open questions

| # | Question | Recommendation | Needed by |
|---|---|---|---|
| O1 | Quarters of 2:00 or 2:30 | **Decided 31 December 2026: 2:00**, as recommended. Leon's phone check can still change it | Done |
| O2 | Seven positions, or the twelve traditional names | Seven for recruiting and ratings. The lineup screen can still print "Full-forward" on the spot | Club switch-over |
| O3 | Squad cap for 12 on and 4 on the bench | 32, up from 30, with a full group of 16 and the short-side rule in the whole-game plan | Club switch-over |
| O4 | Ladder: 4 points a win, 2 a draw, then percentage | Yes. Percentage is a new tie-break rule in `src/data/competition.ts` | Club switch-over |
| O5 | Can a behind be rushed on purpose? | Yes for a defender under pressure on his own line, conceding one point | A3 |
