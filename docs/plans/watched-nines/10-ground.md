# 10. Wake up the bench, the hill and the officials

Watch the people nearest the corner. The front row starts standing as the winger gets clear. A couple of reserves lean out for a look. If the fullback gets him, the roar comes from the other end.

## First change · priority 9

Share the [clean-break cue](08-direction.md) between the match picture, existing spectator poses and the bench. Stage a small movement ahead of the runner. Use position, side and stable seat variation. Some people keep their seats. Only available reserves can get up. A player leaving the field, an empty seat or a sin-binned player should keep the right picture. The result belongs to the actual decision and can go either way.

Use the crowd update in `MatchScene`, the existing fan atlas in `art/match/crowd.ts` and the reserve and official pictures. Reuse textures and the crowd's existing update frequency. Avoid one new animation loop per spectator. Switching Reduce Motion clears any moving swell immediately. Recheck [#1617](https://github.com/ch-leon/nrl-sim/issues/1617), [#1430](https://github.com/ch-leon/nrl-sim/issues/1430) and [#1708](https://github.com/ch-leon/nrl-sim/issues/1708).

## Follow the footy

| Play | Near the bench | In the crowd and on the line |
|---|---|---|
| Routine carry | Coach nods, most stay seated | Scattered claps |
| Big hit | Two reserves recoil | Front row flinches |
| Bomb | Heads tip up | Chasers and touch judge keep running |
| Dropped sitter | Hands on head | Groan rolls through the attacking end |
| Away winner | Travelling bench erupts | Small pocket of away colours jumps up, home end slumps |
| Close call in touch | Both benches look at the flag | Judge signals only on a real ruling |

Cast a few regulars at home fixtures. The bloke with the pie, a kid in the fullback's jumper, the fan with a misspelt sign, the folding chair and the visiting fan among the locals can recur by club and seat. Save mascot antics and the dog for stoppages. Keep the referee moving with advantage, release and touch decisions.

**Done when** a break that gets stopped and one that goes the distance have the same anticipation and different payoffs. Check a sparse hill and a packed grandstand, a bench after interchanges, both sidelines, night rain, a seek and reduced motion. The footy remains the easiest thing to follow.

[All 16 plans](README.md) · [First ten changes](README.md#first-ten-changes)
