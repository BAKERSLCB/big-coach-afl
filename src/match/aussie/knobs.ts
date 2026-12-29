// src/match/aussie/knobs.ts — every number the Aussie rules sim uses, registered by name
// with the shared knob registry. docs/specs/aussie-rules-tuning.md has a row for each.
// Percentages are written as the spec writes them (30 means 30%); distances are metres,
// speeds metres a second and times seconds. A comment names the spec section a number came
// from; one with no section is A1's own starting value.
import { knobRegistry, type Overrides } from '../core/knobs';

export const AUSSIE = {
  stat: {
    /** The spec's baselines are for two 60-rated players. */
    baseline: 60,
  },
  /** Position fit (whole-game plan, "Learn a second job"), %. */
  fit: { natural: 100, related: 92, unrelated: 80 },
  /** Height in Aerial and Ruck (§5.2): points a centimetre from `from`, capped. */
  height: { from: 190, perCm: 0.5, cap: 6 },
  /** The lab match. A1 is passages, not quarters: each runs from a centre bounce to a score or a ball out. */
  passage: { count: 10, cap: 75, deadPause: 2.2, goalPause: 3.4, resetMost: 8 },
  /** §5.1 The kick to a teammate, % on target by length. */
  kick: {
    short: 90, medium: 76, long: 60,
    shortTo: 12, mediumTo: 20, longTo: 32,
    pressure: 15,
    perDelivery: 0.4,
    /** Clear by this much, an on-target kick is marked this often. */
    clearBy: 2.5, clearMark: 92,
    /** A mark needs this much travel in the air. */
    markFrom: 10,
    /** A miss comes down this far from where it was meant. */
    missLeast: 3, missMost: 7,
    speed: 19,
    peakShort: 1.7, peakMedium: 3.2, peakLong: 7,
    /** Across the ground by this much, going no more than `switchGain` forward, is a switch. */
    switchAcross: 18, switchGain: 14,
  },
  /** §5.1 A handball. */
  handball: { free: 92, guarded: 78, freeTo: 6, most: 12, pressure: 15, perHandling: 0.4, speed: 13 },
  /** §5.2 The marking contest. The free kick row is 0 until A3 and its share goes back to the rest. */
  mark: {
    attacker: 30, defender: 20, spoil: 34, drop: 9, free: 0,
    reach: 2.2,
    /** Rating points of advantage for one percentage point, and the most it can move. */
    perPoint: 0.5, most: 10,
    front: 4, runUp: 3, runUpFrom: 4.5,
    extraDefender: 9, extraAttacker: 6,
    spoilLeast: 2.5, spoilMost: 6,
    setBack: 1.5, playOn: 0.6, playOnClear: 7,
    /** Metres from the kicker the man on the mark stands it. The laws say fifteen in from a full-size ground. */
    stand: 5,
  },
  /** A ball coming down is settled this long before it lands, so men can leave the ground in time. No kick hangs for less than 1.2 s. */
  contest: { lead: 0.7, perSide: 2 },
  /** From making up his mind to the ball leaving him, seconds. It comes out of `choose.think`. */
  wind: { kick: 0.3, snap: 0.2, handball: 0.15, /** Share of his running pace while he does it. */ pace: 0.75 },
  /** §5.3 The loose ball. */
  loose: { perMetre: 10, perPoint: 0.5, most: 15, reach: 2, grab: 0.9, extraAttacker: 5, rollMost: 5 },
  /** §5.4 Only two of the five rows until A3: away in time, or spilled. */
  tackle: { away: 40, spill: 22, reach: 1.15, perPoint: 0.5, most: 15, stun: 0.7, prior: 0.35,
    /** Seconds he is held before it comes out, how fast he drags the other man meanwhile, and how long he is down after. */
    holdLeast: 0.5, holdMost: 0.9, drag: 1.4, down: 1.1 },
  /** §5.5 The ruck. */
  ruck: { perPoint: 0.5, most: 25, toHand: 60, up: 1.3, peak: 5 },
  /** §5.6 The shot, % goal straight in front from a set kick. */
  shot: {
    close: 88, near: 70, far: 50, beyond: 28,
    closeTo: 12, nearTo: 20, farTo: 31, most: 38,
    angle: 30, onRun: 12, snap: 20, perKicking: 0.5,
    behind: 75,
    /** Going back for it: metres back, seconds to walk there, to look at the goals and to run in, and how far short of his mark he kicks it. */
    back: 6, walk: 2.3, sight: 1.2, runIn: 1.9, short: 1.2,
    /** Points a shot must be worth before a player on the move takes one. */
    runWorth: 2.8, setWorth: 2.2,
  },
  /** Choosing what to do with the ball. Values are points a possession is worth. */
  choose: {
    think: 0.75, rushed: 0.42, again: 0.45,
    carryMost: 18, bounceEvery: 9, pressureAt: 3,
    worthBack: 0.4, worthFront: 3.2,
    turnover: 0.8, free: 0.8, noise: 0.7,
    kickLeast: 8,
    /** Points a kick inside 50 gains for each point of Aerial a key forward has over his man. */
    target: 0.08,
    /** What a handball gives up against a kick, in points: it gains no ground. Less with a man on him. */
    handball: 1.6, handballRushed: 1.1,
  },
  /** Off the ball. */
  shape: {
    follow: 0.42, across: 0.22,
    guardOff: 2.4, zone: 0.6, zoneFrom: 28,
    /** Seconds before a defender reads a kick off the boot and turns to the drop. */
    react: 0.4,
    leadFrom: 10, leadTo: 42, leadLength: 13, leadTime: 1.9, leadRest: 2.4,
    /** Men of the side with the ball on a lead at once: more than this and they run into each other. */
    leaders: 3,
    helpers: 2, foot: 2.6, chasers: 2,
    jog: 0.62, run: 0.88,
  },
};

const registry = knobRegistry(AUSSIE, { hint: 'docs/specs/aussie-rules-tuning.md lists them' });
export const checkAussie = (over: Overrides): string[] => registry.check(over);
export const applyAussie = (over: Overrides): (() => void) => registry.apply(over);
export const listAussie = (): { path: string; value: number }[] => registry.list();
