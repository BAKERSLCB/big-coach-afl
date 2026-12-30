# Saved careers

Tests, phone checks and QA scripts start from these when they need a career part-way through
a season. [`scripts/save-captures.ts`](../../../scripts/save-captures.ts) writes every file:

```bash
npx vite-node scripts/save-captures.ts            # both packs
npx vite-node scripts/save-captures.ts --pack au
```

Each is a real career: the game's own new-club setup, a confirmed league, then matches played by
the QA systems with no coaching. The seed is fixed, so the same code writes the same bytes.

| File (`au-` and `uk-`) | The career |
| --- | --- |
| `initial-choice` | A new club, before its first league is confirmed |
| `active` | Week 1, league confirmed |
| `week-4`, `week-5` | The Skills Camp can be booked; the Showground can be booked |
| `week-6`, `week-7` | Open Cup registration's last week; the first Cup week |
| `week-13`, `week-14` | The Invitational can be booked; the Invitational |
| `week-19` | The last Cup week, with the league rounds done |
| `week-6-match`, `week-14-match` | That week's match, held part-way through |
| `next-season-choice` | The season closed, the next league not chosen |

Read them with [`tests/helpers/savedCareer.ts`](../../helpers/savedCareer.ts), or
`scripts/e2e-webkit/savedCareer.mjs` from a browser script.
`tests/core/savedCaptures.test.ts` checks that each one loads unchanged.

Run the script again when the save format, the calendar or the match engine moves, and commit
what it writes. They are set-up, not history: nothing here proves that an old save still loads.
The first time `SAVE_VERSION` moves, keep a copy of the version before it in its own folder for
the upgrade test.
