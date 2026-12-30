// Write the saved careers the tests and phone runs start from (tests/fixtures/saves).
// npx vite-node scripts/save-captures.ts [--pack au|uk]
//
// Every capture is a real career: the production League setup, a confirmed entry and
// matches simulated by the QA systems, with no coaching. The seed is fixed, so the
// same code writes the same bytes. Run it again when the save format, the calendar or
// the match engine moves, and commit what it writes.
import './primeField';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { bus, type Events } from '../src/core/events';
import { __setStorage, __unlockSaves, importSave, saveIfChanged, setActiveSlot } from '../src/core/save';
import { getState, loadState } from '../src/core/state';
import { setCareerNamespace } from '../src/core/storage/local';
import { liveMatchKey, slotKey } from '../src/core/storageKeys';
import { advanceWeek, clearHeldWeek, clearSeasonHooks, clearTickHooks, failedIntervalProblem } from '../src/core/time';
import { LiveSim } from '../src/match/league/live';
import { advanceWeekAsTapped, checkState, registerAllSystems } from '../src/qa/soak';
import { startLeagueCareer } from '../src/systems/leagueCareerSetup';
import { previewLeagueEntry } from '../src/systems/leagueEntry';
import { confirmLeagueEntry } from '../src/systems/leagueEntryCommit';

const SEED = 573;
const SLOT = 1;
/** The weeks saved as they start: the camp, both of Mick's days, a cup week and the run home. */
const WEEKS: readonly number[] = [4, 5, 6, 7, 13, 14, 19];
/** The weeks also saved with the club's match on, this many ticks in. */
const HELD_WEEKS: readonly number[] = [6, 14];
const HELD_TICKS = 720;

const args = process.argv.slice(2);
const only = args.includes('--pack') ? args[args.indexOf('--pack') + 1] : undefined;
const packs = (['au', 'uk'] as const).filter((pack) => only === undefined || pack === only);
if (!packs.length) throw new Error('--pack must be au or uk');
const out = fileURLToPath(new URL('../tests/fixtures/saves/', import.meta.url));
mkdirSync(out, { recursive: true });

const bytes = new Map<string, string>();
const storage = {
  getItem: (key: string) => bytes.get(key) ?? null,
  setItem: (key: string, value: string) => { bytes.set(key, value); },
  removeItem: (key: string) => { bytes.delete(key); },
};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });

function write(name: string, text: string): void {
  // Level 9 and no timestamp: the same career gives the same file.
  writeFileSync(`${out}${name}.json.gz`, gzipSync(text, { level: 9 }));
  console.log(`${name}: ${Math.round(text.length / 1024)} KB`);
}

/** The slot's own bytes, once the career is sound and loads as it was written. */
function capture(name: string): string {
  const problem = failedIntervalProblem() ?? checkState(getState())[0];
  if (problem) throw new Error(`${name}: ${problem}`);
  if (!saveIfChanged(getState(), true)) throw new Error(`${name}: the career would not save`);
  const raw = bytes.get(slotKey(SLOT))!;
  const read = importSave(raw);
  if (!read.ok) throw new Error(`${name}: ${read.message}`);
  if (read.repairs.length || JSON.stringify(read.state) !== raw) throw new Error(`${name}: loading changed the career`);
  write(name, raw);
  return raw;
}

/** Kick this week's match off, watch it for a while and keep the record the game writes. */
function captureHeldMatch(name: string, weekStart: string): void {
  let kickoff: Events['match:started'] | undefined;
  const off = bus.on('match:started', (event) => { kickoff = event; });
  try { advanceWeek(); } finally { off(); }
  if (!kickoff) throw new Error(`${name}: no match to hold`);
  const { home, away, live } = kickoff;
  const sim = new LiveSim(home, away, live.seed, live);
  while (sim.tick < HELD_TICKS && !sim.finished) sim.step();
  if (!live.onProgress?.(live.calls ?? [], sim.tick, live.plans ?? [], live.controls)) throw new Error(`${name}: no record was written`);
  write(name, bytes.get(liveMatchKey(SLOT))!);
  // Back to the week's start: the season goes on as if nobody had looked.
  clearHeldWeek();
  bytes.delete(liveMatchKey(SLOT));
  loadState(JSON.parse(weekStart) as ReturnType<typeof getState>);
}

async function season(pack: 'au' | 'uk'): Promise<void> {
  bus.clear(); clearHeldWeek(); clearTickHooks(); clearSeasonHooks();
  bytes.clear();
  setCareerNamespace(null); __setStorage(storage); __unlockSaves(); setActiveSlot(SLOT);
  const started = await startLeagueCareer({ clubName: `QA ${pack.toUpperCase()} League`, seed: SEED, pack },
    { slot: SLOT, expectedOriginal: null });
  if (!started.ok) throw new Error(started.message);
  registerAllSystems();
  capture(`${pack}-initial-choice`);
  const preview = previewLeagueEntry(getState(), getState().competitions!.world!.profile.startingDivisionId);
  if (!preview.ok) throw new Error(preview.message);
  const entry = confirmLeagueEntry(preview.preview);
  if (!entry.ok) throw new Error(entry.message);
  capture(`${pack}-active`);
  while (getState().competitions!.leagueCareer!.phase === 'active') {
    const { week } = getState();
    if (WEEKS.includes(week)) {
      const raw = capture(`${pack}-week-${week}`);
      if (HELD_WEEKS.includes(week)) captureHeldMatch(`${pack}-week-${week}-match`, raw);
    }
    advanceWeekAsTapped();
  }
  capture(`${pack}-next-season-choice`);
}

for (const pack of packs) await season(pack);
