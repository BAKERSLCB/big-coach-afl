# 16. Keep the ridiculous stuff rare

A prop puts a bloke on his backside. For once his headgear spins round. The game keeps moving. By the time someone asks if that really happened, the hooker has already picked it up.

## First useful build

Watch a handful of full games and note the first rare animation that starts feeling familiar. Add one alternative to that event's existing pool. Keep its trigger frequency, duration and cooldown. Choose the variation deterministically from the same player and moment. Leave the normal move fully legible underneath. Reuse the existing rare highlight paths in `src/labs/art/trial/highlights.ts` and [#1623](https://github.com/ch-leon/nrl-sim/issues/1623).

| Real event | Existing or proposed gag | Readability guard |
|---|---|---|
| Dominant hit | Lightning or flying boots | Do not cover possession or look like an injury |
| Sold dummy | Defender hugs the training bag | Keep the real opposing player and ball recognisable |
| Exceptional catch | Wings, briefly | Fold away before landing |
| Fend | Headgear turns backwards | Only when the defender wears it |
| Powerful carry | Three little steam puffs | Behind the runner, away from the ball |
| Huge touch-finder | Tiny rocket tail | Clear before the deciding bounce |
| Exhausted runaway | Scorer lies down for a breather | Only after the real grounding |
| Ankle tap | Defender finds himself holding a sock | A save and a miss get different endings |

## Keep the tone

Let the humour come from the situation. Protect injuries, serious stoppages, the result of a tight final, crowd safety and the actual officials' signals. No fake penalty flags or second ball. A joke in the commentary can carry the moment alone. Skip new flashes, shakes and moving trails with Reduce Motion. Keep the club voice within the [tone guide](../../hub/tone.md).

**Done when** the same rare event still occurs at the same ticks across the reference fixtures, the variant is recognisable on replay from either end and the ordinary version remains common. Check the previous and new distribution with the same fixtures, including fixtures with no gag at all. Test ×1, ×2, sound off and reduced motion.

[All 16 plans](README.md) · [First ten changes](README.md#first-ten-changes)
