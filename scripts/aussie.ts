// scripts/aussie.ts — the Aussie rules match over many seeds, from the command line.
//
//   npm run aussie                         even sides, 400 runs
//   npm run aussie -- --home local --away mallee --seeds 400
//   npm run aussie -- --home local --away mallee --swap 0,11    paired: with and without
//   npm run aussie -- --knobs kick.long:55,mark.attacker:34
//   npm run aussie -- --from 1001 --seeds 100     another block of seeds, to run in parallel
//   npm run aussie -- --list               every knob and its value
import { applyAussie, listAussie } from '../src/match/aussie/knobs';
import { compareSwap, looks, measure } from '../src/match/aussie/measure';
import { ALL_IDS, club, isClub } from '../src/match/aussie/lab/clubs';
import { parseKnobs } from '../src/match/lab/runControl';

const args = process.argv.slice(2);
const opt = (name: string, or: string): string => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? or) : or;
};
if (args.includes('--list')) {
  for (const k of listAussie()) console.log(`${k.path.padEnd(28)} ${k.value}`);
  process.exit(0);
}
const knobs = parseKnobs(opt('knobs', ''));
if (knobs) applyAussie(knobs);
const named = (side: string, or: string): ReturnType<typeof club> => {
  const id = opt(side, or);
  if (isClub(id)) return club(id);
  console.error(`No club called "${id}". There is ${ALL_IDS.join(', ')}.`);
  process.exit(1);
};
const home = named('home', 'even');
const away = named('away', 'even2');
const from = Number(opt('from', '1'));
const seeds = Array.from({ length: Number(opt('seeds', '400')) }, (_, i) => from + i);
const f = (n: number, d = 2): string => n.toFixed(d);

const t = measure(home, away, seeds);
const each = (n: number): string => f(n / t.runs, 1);
const dry = [...t.dry].sort((a, b) => a - b);
console.log(`${home.name} v ${away.name}: ${t.runs} matches of ${f(t.seconds / t.runs / 60, 1)} minutes, ${f(t.seconds / t.goals, 0)} s to a goal`);
console.log(`A match: ${each(t.kicks)} kicks, ${each(t.handballs)} handballs, ${each(t.marks)} marks (${each(t.contested)} contested, ${each(t.grabs)} big grabs, ${each(t.intercepts)} intercepts)`);
console.log(`         ${each(t.spoils)} spoils, ${each(t.tackles)} tackles, ${each(t.switches)} switches, ${each(t.rebounds)} rebounds`);
console.log(`         ${each(t.goals)} goals, ${each(t.behinds)} behinds, ${each(t.outs)} out (${each(t.full)} on the full); longest without a goal ${f(dry[Math.floor(dry.length / 2)]!, 0)} s, one in ten ${f(dry[Math.floor(dry.length * 0.9)]!, 0)} s`);
console.log(`Points a match ${f(t.points.home / t.runs, 1)} to ${f(t.points.away / t.runs, 1)}; home win share ${f((100 * t.wins.home) / t.runs, 1)}%`);

const l = looks(home, away, seeds.slice(0, 40));
const three = (v: readonly number[]): string => v.map((x) => f(x)).join(' / ');
console.log(`Looks: glued pairs ${f(l.glued, 1)}%, gap ${f(l.gap, 1)} m, with room ${f(l.room, 1)}%, crowd ${f(l.crowd, 1)}%, heap ${f(l.heap, 1)}%, standing ${f(l.still, 1)}%, turns on his heel ${f(l.jinks)} a man a minute`);
console.log(`       control to disposal ${three(l.control)} s, to tackle ${three(l.caught)} s, kicks to handballs ${f(l.ratio)}`);
console.log(`       contested ${f(l.contested, 1)}% of marks, spoils a contested mark ${f(l.spoils)}, kicks back ${f(l.back, 1)}%, straight back to him ${f(l.returned, 1)}%\n`);

const swap = opt('swap', '').split(',').map(Number);
if (swap.length === 2) {
  const s = compareSwap(home, away, seeds, [{ tick: 0, side: 'home', a: swap[0]!, b: swap[1]! }]);
  console.log(`\nSwap ${home.men[swap[0]!]!.name} and ${home.men[swap[1]!]!.name}, same seeds, a match:`);
  const row = (label: string, r: (typeof s)['for']): void => console.log(`  ${label.padEnd(30)} ${f(r.before)} to ${f(r.after)}  (${r.change >= 0 ? '+' : ''}${f(r.change)} ± ${f(r.within)})`);
  row('entries aimed at full forward', s.deepTargets);
  row('marked, ours', s.deepMarks);
  row('marked, theirs', s.deepMarksConceded);
  row('marks inside our 50', s.marksInside);
  row('marks inside theirs, conceded', s.marksConceded);
  row('points for', s.for);
  row('points against', s.against);
  row('margin', s.margin);
}
