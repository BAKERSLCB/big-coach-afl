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
  /** The lab match. Passages, not quarters: each runs from a centre bounce to the next goal, or until it has gone on long enough. */
  passage: { count: 7, cap: 75,
    /** A behind or a ball out with less than this left, seconds, ends it too. */
    last: 12,
    deadPause: 1.8, goalPause: 4.2,
    /** Seconds the scorer's mates are round him before they head back. */
    party: 2.2,
    setUp: 3, resetLeast: 1.5, resetMost: 6,
    /** The men not at the bounce need only be this near their spots, metres. */
    near: 9 },
  /** §5.1 The kick to a teammate, % on target by length. */
  kick: {
    short: 90, medium: 76, long: 60,
    shortTo: 12, mediumTo: 20, longTo: 32,
    pressure: 15,
    perDelivery: 0.4,
    /** Clear by this much, an on-target kick is marked this often. */
    clearBy: 2, clearMark: 92,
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
    attacker: 25, defender: 13, spoil: 46, drop: 9, free: 0,
    reach: 2.2,
    /** Rating points of advantage for one percentage point, and the most it can move. */
    perPoint: 0.5, most: 10,
    front: 4, runUp: 3, runUpFrom: 4.5,
    extraDefender: 9, extraAttacker: 6,
    spoilLeast: 2.5, spoilMost: 6,
    setBack: 1.7, playOn: 1.2, playOnClear: 5,
    /** Metres from the kicker the man on the mark stands it. The laws say fifteen in from a full-size ground. */
    stand: 5,
  },
  /** A ball coming down is settled this long before it lands, so men can leave the ground in time. No kick hangs for less than 1.2 s. */
  contest: { lead: 0.7 },
  /** From making up his mind to the ball leaving him, seconds. It comes out of `choose.think`. */
  wind: { kick: 0.3, snap: 0.2, handball: 0.15, /** Share of his running pace while he does it. */ pace: 0.75 },
  /** §5.3 The loose ball. */
  loose: { perMetre: 10, perPoint: 0.5, most: 15, reach: 2, grab: 0.9, extraAttacker: 5, rollMost: 5 },
  /** §5.4 Only two of the five rows until A3: away in time, or spilled. */
  tackle: { away: 40, spill: 22, reach: 1.05, perPoint: 0.5, most: 15, stun: 0.7, prior: 0.55, safe: 0.4,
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
    runWorth: 2.5, setWorth: 2.2,
  },
  /** Choosing what to do with the ball. Values are points a possession is worth. */
  choose: {
    think: 1.2, rushed: 0.7, again: 0.5,
    carryMost: 18, bounceEvery: 9, pressureAt: 3,
    worthBack: 0.4, worthFront: 3.8,
    turnover: 0.8, free: 0.8, noise: 0.7,
    kickLeast: 10.5,
    /** Points off a kick to a man who is covered, outside the 50, and off one that goes backward (twice over inside his own 40 m). */
    pack: 1.6, back: 0.8,
    /** Seconds after a kick lands before it can go back to the man who kicked it. */
    giveBack: 4,
    /** Long down the line when nobody is on: how far, how near the boundary, and what it is worth. */
    line: 28, lineIn: 9, lineWorth: 0.6,
    /** Points a kick inside 50 gains for each point of Aerial a key forward has over his man. */
    target: 0.08,
    /** What a handball gives up against a kick, in points: it gains no ground. Less with a man on him. */
    handball: 1.1, handballRushed: 0.6,
  },
  /** Off the ball (shape.ts). */
  shape: {
    follow: 0.48, across: 0.22,
    /** Nobody holds a spot nearer either goal line than this, and the wing stays this close to the line, metres. */
    deepest: 9, wide: 7,
    /** Metres goal side a defender stands: tight, and how much further off once the ball is `sagFrom` + `sagOver` away from his man. `offMost`: some stand further off than others. */
    guardOff: 2.2, sag: 3, sagFrom: 9, sagOver: 15, offMost: 2.3,
    /** How far a man who is sagging folds in toward the corridor, 0 to 1. */
    fold: 0.16,
    /** An opponent this near goal with the ball this near it is minded closely: only this share of the sag. */
    danger: 28, dangerBall: 58, dangerSag: 0.5,
    /** Forwards without it drift back toward their own spots once the ball is this far off, 0 to 1. */
    zone: 0.45, zoneFrom: 26,
    /** Seconds behind his man each defender is. */
    lateLeast: 0.2, lateMost: 0.6,
    /** Metres a man's place moves before he bothers to, a long way from the ball. */
    fidget: 1.6,
    /** Metres an attacker works himself off the nearest man while he waits. */
    slip: 1.5,
    /** Seconds before a defender reads a kick off the boot and turns to the drop. */
    react: 0.5,
    /** Seconds later he is to all of that for each point of Footy IQ under the baseline, and sooner for each one over. */
    read: 0.035,
    leadFrom: 9, leadTo: 42, leadLength: 13, leadLeast: 1.2, leadMost: 1.9, leadRest: 3,
    /** Men of the side with the ball on a lead at once. */
    leaders: 3,
    /** The man free behind the ball: how far behind it, and how long he has the job. */
    spareLeast: 12, spareMost: 26, spareFor: 5,
    /** The man running past for the handball: how far to the side, how fast he goes by, and the furthest he comes from. */
    outletOff: 4.5, outletPace: 4.5, outletFrom: 16,
    /** The second man at whoever has it cuts off the way to goal from this far. */
    coverOff: 7,
    walk: 1.5, hurry: 1.3,
    jog: 0.62, run: 0.88,
  },
  /** A ball coming down with men under it. */
  pack: {
    /** Most men going up for it, both sides together. */
    up: 3,
    /** Metres in front of the drop and behind it that the two crumbers wait, and how long before it lands they go in, seconds. */
    front: 2.6, back: 2.4, early: 0.25,
    /** Everybody else keeps this far off a pack, a loose ball or a tackle, metres. */
    clear: 6.5,
    /** The second man after a loose ball only goes in if he is this close behind the first, metres. */
    second: 1.6,
  },
  /** Out of bounds: thrown back in over the boundary umpire's head. */
  throwIn: { far: 9, up: 1.3, peak: 5.5, least: 1.4, most: 4, ruckFrom: 26, clear: 9 },
  /** After a behind. */
  kickIn: { out: 3.5, least: 0.6, most: 5, toss: 0.7, look: 1.5, stand: 8, zone: 6 },
};

const registry = knobRegistry(AUSSIE, { hint: 'docs/specs/aussie-rules-tuning.md lists them' });
export const checkAussie = (over: Overrides): string[] => registry.check(over);
export const applyAussie = (over: Overrides): (() => void) => registry.apply(over);
export const listAussie = (): { path: string; value: number }[] => registry.list();
