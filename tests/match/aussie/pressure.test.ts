// A3: pressure. The tackle table and prior opportunity, every free kick there is, a behind rushed on purpose, a
// free on the siren, and that all of it is the same from either end, from a seek and from a link.
import { describe, expect, it, vi } from 'vitest';
import { Runner, replayTo } from '../../../src/match/core/engine';
import { dist } from '../../../src/match/core/vec';
import { tackleTable, type TackleResult } from '../../../src/match/aussie/contests';
import { FOUL_NAME } from '../../../src/match/aussie/fouls';
import { attackDir, endsIn, goalOf, otherSide, upfield, type Side } from '../../../src/match/aussie/ground';
import { AUSSIE, applyAussie } from '../../../src/match/aussie/knobs';
import { AussieLab, parseAussieHash } from '../../../src/match/aussie/lab/controller';
import { playOut } from '../../../src/match/aussie/measure';
import { TEAMS } from '../../../src/match/aussie/sheets';
import { AussieSim } from '../../../src/match/aussie/sim';
import { points, type AussieEvent, type Foul } from '../../../src/match/aussie/snapshot';
import { popupsIn } from '../../../src/match/aussie/view/hud/popups';
import { chipFor } from '../../../src/match/aussie/view/hud/scoreboard';
import { summaryModel } from '../../../src/match/aussie/view/hud/summary';
import { teamDays } from '../../../src/match/aussie/view/hud/tally';
import { Stage } from '../../../src/match/aussie/view/stage';
import { Commentary, plainLine } from '../../../src/match/aussie/words';
import { teams } from './match';

vi.setConfig({ testTimeout: 60_000 });
const local = TEAMS.local!;
const mallee = TEAMS.mallee!;
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v));
const sum = (t: Record<string, number>): number => Object.values(t).reduce((n, v) => n + v, 0);
const PAID: readonly Foul[] = ['holding', 'back', 'arms', 'high', 'bounce', 'rushed'];

/** Play on until `until` is true of the sim, or the match is over: false. */
function playTo(sim: AussieSim, until: () => boolean): boolean {
  while (!sim.finished) {
    sim.step();
    if (!sim.finished && until()) return true;
  }
  return false;
}
/** With these knobs, and put back after. */
function withKnobs<T>(knobs: Record<string, number>, run: () => T): T {
  const undo = applyAussie(knobs);
  try { return run(); } finally { undo(); }
}

describe('the tackle table', () => {
  it('is the spec’s five rows between two level men with a chance to be rid of it', () => {
    const t = tackleTable({ edge: 0, prior: true });
    for (const [k, v] of Object.entries({ away: 40, spill: 22, holding: 14, ballUp: 12, broken: 12 })) expect(t[k as TackleResult], k).toBeCloseTo(v, 9);
  });

  it('is never holding the ball without prior opportunity: that share is a ball-up, and nothing else moves', () => {
    const t = tackleTable({ edge: 0, prior: false });
    expect(t).toMatchObject({ holding: 0, ballUp: expect.closeTo(26, 9), away: expect.closeTo(40, 9), spill: expect.closeTo(22, 9), broken: expect.closeTo(12, 9) });
    // Nor is a man run down in his first step.
    expect(tackleTable({ edge: 0, prior: false, runDown: true })).toEqual(t);
  });

  it('puts twenty points on holding the ball for a man who is run down from behind', () => {
    const [even, caught] = [tackleTable({ edge: 0, prior: true }), tackleTable({ edge: 0, prior: true, runDown: true })];
    expect(caught.holding - even.holding).toBeCloseTo(20, 9);
    for (const k of ['away', 'spill', 'ballUp', 'broken'] as const) expect(caught[k], k).toBeLessThan(even[k]);
  });

  it('gives the better man a little more of it, and no more than its cap', () => {
    const at = (edge: number): number => tackleTable({ edge, prior: true }).away;
    expect(at(10) - at(0)).toBeCloseTo(10 * AUSSIE.tackle.perPoint, 9);
    expect(at(0) - at(-10)).toBeCloseTo(10 * AUSSIE.tackle.perPoint, 9);
    expect(at(99) - at(0)).toBeCloseTo(AUSSIE.tackle.most, 9);
    for (const edge of [-90, -20, 0, 20, 90]) for (const prior of [true, false]) for (const runDown of [true, false]) {
      const t = tackleTable({ edge, prior, runDown });
      expect(sum(t)).toBeCloseTo(100, 9);
      expect(Math.min(...Object.values(t))).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('a tackle on the ground', () => {
  it('comes out as the table has it, and only a man who has had his chance is ever holding it', () => {
    const n = { prior: 0, none: 0, holding: 0, ballUp: 0, away: 0, spill: 0, ran: 0, quick: 0 };
    for (let seed = 1; seed <= 16; seed++) {
      const sim = new AussieSim(TEAMS.even!, TEAMS.even2!, seed);
      const st = sim.state;
      let had = false;
      while (!sim.finished) {
        const [before, carry] = [st.wrap, st.carry];
        sim.step();
        if (!st.wrap || before) continue;
        const w = st.wrap;
        had = st.tick >= carry!.chance;
        n[had ? 'prior' : 'none']++;
        if (w.foul === 'high' || w.foul === 'back') continue;
        if (w.foul === 'holding') {
          expect(had, `seed ${seed} at ${st.tick}`).toBe(true);
          n.holding++;
          if (w.ranDown) {
            // He had run, and the man who has him is behind him.
            expect(dist(carry!.from, st.men[w.carrier]!.body.pos)).toBeGreaterThanOrEqual(AUSSIE.tackle.ranFrom);
            n.ran++;
          }
        } else if (w.trapped) {
          n.ballUp++;
          if (!had) n.quick++;
        } else if (w.to !== null) n.away++;
        else n.spill++;
      }
    }
    const all = n.prior + n.none;
    expect(all).toBeGreaterThan(300);
    expect(Math.min(n.prior, n.none, n.holding, n.ran, n.quick)).toBeGreaterThan(4);
    // Of the ones that stick (88 in 100). Away is short of its share by the ones with nobody to give it to.
    expect(n.away / all).toBeGreaterThan(0.33);
    expect(n.away / all).toBeLessThan(0.52);
    expect(n.holding / n.prior).toBeGreaterThan(0.1);
    expect(n.holding / n.prior).toBeLessThan(0.32);
    expect(n.quick / n.none).toBeGreaterThan(0.2);
  });

  it('is prior opportunity from a moment after he can first be tackled, later for a ball won in traffic, and at once off a mark he played on from', () => {
    let [soft, hard, on] = [0, 0, 0];
    for (let seed = 1; seed <= 4; seed++) {
      const sim = new AussieSim(local, mallee, seed);
      const st = sim.state;
      let was = st.carry;
      let marked = false;
      while (!sim.finished) {
        sim.step();
        const c = st.carry;
        if (c && c !== was) {
          const { prior, safe, clear } = AUSSIE.tackle;
          const won = st.events.some((e) => e.kind === 'gather' && e.contested);
          expect((c.chance - c.since) / 20).toBeCloseTo(prior + clear + (won ? safe : 0), 6);
          if (won) hard++; else soft++;
        }
        // It is counted from when he took the mark, so by the time he plays on he has had it.
        if (c && c === was && marked && !c.protectedMark) {
          expect(st.tick).toBeGreaterThan(c.chance);
          on++;
        }
        marked = !!c?.protectedMark;
        was = c;
      }
    }
    expect(Math.min(soft, hard, on)).toBeGreaterThan(10);
  });
});

describe('a free kick', () => {
  /** Every free paid in a match, with who had the ball just before it and what came next. */
  const seen = new Map<Foul, { e: AussieEvent; had: number | null; free: AussieEvent; quarter: number }[]>();
  const kicks: { side: Side; quarter: number }[] = [];
  let unsafe = 0;
  const fill = (): void => {
    if (seen.size) return;
    for (let seed = 1; seed <= 45; seed++) {
      const sim = new AussieSim(local, mallee, seed);
      const st = sim.state;
      let had: number | null = null;
      let e: AussieEvent | null = null;
      let mine = -1;
      while (!sim.finished) {
        if (st.ball.kind === 'held') had = st.ball.by;
        else if (st.ball.kind === 'flight' && st.ball.what === 'kick') had = null;
        sim.step();
        if (sim.finished) break;
        for (const x of st.events) {
          if (x.kind === 'foul') {
            e = x;
            const s = sim.snapshot();
            expect(s).toMatchObject({ phase: 'dead', reason: 'foul', restart: { kind: 'free', by: x.man }, ball: { kind: 'loose' }, shot: null });
          }
          if (x.kind === 'free') {
            mine = x.man!;
            if (x.foul !== 'full') {
              seen.set(x.foul!, [...(seen.get(x.foul!) ?? []), { e: e!, had, free: x, quarter: x.quarter! }]);
              kicks.push({ side: x.side!, quarter: x.quarter! });
            }
          }
        }
        // It is his, like a mark, until he kicks it or plays on: nobody may touch him.
        if (mine >= 0 && st.carry && st.ball.kind === 'held' && st.ball.by === mine) {
          if (st.carry.protectedMark) { if (st.lunge || st.wrap) unsafe++; } else mine = -1;
        } else if (st.ball.kind === 'flight') mine = -1;
      }
    }
  };

  it('is paid for every reason there is, and goes to the man it was done to or the one who caught him', () => {
    fill();
    for (const foul of PAID) expect(seen.get(foul)?.length ?? 0, foul).toBeGreaterThan(foul === 'bounce' || foul === 'rushed' ? 0 : 12);
    for (const [foul, all] of seen) for (const { e, had, free } of all) {
      const at = `${foul} at ${e.tick}`;
      const [his, off]: [Side, Side] = [e.man! < 12 ? 'home' : 'away', e.other! < 12 ? 'home' : 'away'];
      expect(his, at).toBe(e.side);
      expect(off, at).toBe(otherSide(his));
      expect([free.man, free.side, free.other, free.foul], at).toEqual([e.man, e.side, e.other, foul]);
      // Against the man with the ball for these, and for him when it is the tackler's doing.
      if (foul === 'holding' || foul === 'bounce' || foul === 'rushed') expect(had, at).toBe(e.other);
      if (foul === 'high') expect(had, at).toBe(e.man);
      expect(dist(free.at, e.at), at).toBeLessThan(foul === 'rushed' ? 7 : 3);
    }
    expect(unsafe).toBe(0);
  });

  it('is as likely for either side and in every quarter, whichever way they are kicking', () => {
    fill();
    const home = kicks.filter((k) => k.side === 'home').length / kicks.length;
    expect(home).toBeGreaterThan(0.38);
    expect(home).toBeLessThan(0.62);
    for (const q of [1, 2, 3, 4]) expect(kicks.filter((k) => k.quarter === q).length / kicks.length).toBeGreaterThan(0.15);
  });

  it('in a marking contest comes to either of the two', () => {
    const to = { forward: 0, back: 0 };
    let last: AussieEvent | null = null;
    for (let seed = 1; seed <= 30; seed++) for (const e of playOut(TEAMS.even!, TEAMS.even2!, seed).events) {
      if (e.kind === 'foul' && (e.foul === 'arms' || e.foul === 'back') && last?.kind === 'kick') to[e.side === last.side ? 'forward' : 'back']++;
      if (e.kind !== 'clearance') last = e;
    }
    expect(Math.min(to.forward, to.back)).toBeGreaterThan(6);
  });

  it('in range is a set shot, and from anywhere else a kick to somebody or playing on', () => {
    const after = { shot: 0, kick: 0, on: 0 };
    for (let seed = 1; seed <= 16; seed++) {
      const { events } = playOut(local, mallee, seed);
      events.forEach((e, i) => {
        if (e.kind !== 'free') return;
        const next = events[i + 1]!;
        const near = dist(e.at, goalOf(e.side!, endsIn(e.quarter!)));
        if (next.kind === 'set-shot') {
          expect(next.tick).toBe(e.tick);
          expect(near).toBeLessThanOrEqual(AUSSIE.shot.most);
          after.shot++;
        } else if (next.kind === 'kick' && next.man === e.man) after.kick++;
        else if (next.man === e.man || next.kind === 'tackle' || next.kind === 'foul') after.on++;
        if (near < 25 && Math.abs(e.at.y - 38) < 15) expect(['set-shot', 'time']).toContain(next.kind);
      });
    }
    expect(after.shot).toBeGreaterThan(6);
    expect(after.kick).toBeGreaterThan(25);
    expect(after.on).toBeGreaterThan(2);
  });

  it('for running too far is only for ten metres without a bounce', () => {
    withKnobs({ 'choose.forgets': 100, 'choose.hugs': 100 }, () => {
      let n = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const sim = new AussieSim(local, mallee, seed);
        const st = sim.state;
        while (!sim.finished) {
          const [c, b] = [st.carry, st.ball];
          const from = c && { ...c.from };
          sim.step();
          for (const e of st.events) {
            expect(e.kind).not.toBe('run-bounce');
            if (e.kind !== 'foul' || e.foul !== 'bounce') continue;
            expect(b).toMatchObject({ kind: 'held', by: e.other });
            expect(dist(from!, e.at)).toBeGreaterThanOrEqual(AUSSIE.choose.bounceBy);
            expect(dist(from!, e.at)).toBeLessThan(AUSSIE.choose.bounceBy + 1);
            n++;
          }
        }
      }
      expect(n).toBeGreaterThan(5);
    });
    // And nobody who does bounce it is pulled up.
    withKnobs({ 'choose.forgets': 0, 'choose.hugs': 0 }, () => {
      for (let seed = 1; seed <= 6; seed++) expect(playOut(local, mallee, seed).events.some((e) => e.foul === 'bounce')).toBe(false);
    });
  });
});

describe('a behind rushed on purpose', () => {
  it('is one point and a kick-in with a man on him, at the end he is defending, in every quarter', () => {
    const quarters = new Set<number>();
    let n = 0;
    withKnobs({ 'rush.worth': 9 }, () => {
      for (let seed = 1; seed <= 24; seed++) {
        const { events } = playOut(local, mallee, seed);
        events.forEach((e, i) => {
          if (!e.rushed) return;
          const by: Side = e.other! < 12 ? 'home' : 'away';
          expect([e.kind, e.man, e.side]).toEqual(['behind', null, otherSide(by)]);
          expect(e.at.x).toBeCloseTo(goalOf(e.side!, endsIn(e.quarter!)).x, 6);
          const was = events.slice(0, i).filter((x) => x.score).pop()?.score ?? { home: { goals: 0, behinds: 0 }, away: { goals: 0, behinds: 0 } };
          expect(points(e.score![e.side!]) - points(was[e.side!])).toBe(1);
          expect(e.score![by]).toEqual(was[by]);
          const next = events[i + 1]!;
          if (next.kind !== 'quarter-end' && next.kind !== 'end') expect([next.kind, next.side]).toEqual(['kick-in', by]);
          quarters.add(e.quarter!);
          n++;
        });
      }
    });
    expect(n).toBeGreaterThan(12);
    expect([...quarters].sort()).toEqual([1, 2, 3, 4]);
  });

  it('is only ever with somebody on him. With nobody there it is a free, right in front, and no score', () => {
    let [forced, paid] = [0, 0];
    withKnobs({ 'rush.panic': 100, 'rush.nervous': 40 }, () => {
      for (let seed = 1; seed <= 24; seed++) {
        const sim = new AussieSim(local, mallee, seed);
        const st = sim.state;
        while (!sim.finished) {
          const wound = st.carry?.windup ?? null;
          sim.step();
          const now = st.carry?.windup;
          if (now?.rushed && now !== wound && st.ball.kind === 'held') {
            const m = st.men[st.ball.by]!;
            expect(upfield(m.side, m.body.pos, st.ends)).toBeLessThan(AUSSIE.rush.within + 0.5);
            expect(st.carry!.protectedMark).toBe(false);
            expect(now.pressured).toBe(now.rushed === 'forced');
          }
          for (const e of sim.finished ? [] : st.events) {
            if (e.rushed) forced++;
            if (e.kind !== 'foul' || e.foul !== 'rushed') continue;
            expect(st.events.some((x) => x.kind === 'behind')).toBe(false);
            const { at } = st.restart as { at: { x: number; y: number } };
            expect(dist(at, goalOf(e.side!, st.ends))).toBeLessThan(12);
            paid++;
          }
        }
      }
    });
    expect(paid).toBeGreaterThan(4);
    expect(forced).toBeGreaterThan(2);
  });
});

describe('a free on the siren', () => {
  /** Play a seed to the first free `want` likes, run the clock out on it `wait` ticks after the whistle, and give back what followed to the end of the quarter. */
  function onTheSiren(seed: number, want: (e: AussieEvent) => boolean, wait: number): { paid: AussieEvent; after: AussieEvent[]; sim: AussieSim } | null {
    const sim = new AussieSim(local, mallee, seed);
    const st = sim.state;
    let paid: AussieEvent | null = null;
    if (!playTo(sim, () => !!(paid = st.events.find((e) => (e.kind === 'foul' || (e.kind === 'out' && !!e.full)) && !st.siren && want(e)) ?? null))) return null;
    for (let i = 0; i < wait; i++) sim.step();
    st.left = Math.min(st.left, 1);
    const after: AussieEvent[] = [];
    do {
      sim.step();
      after.push(...st.events);
    } while (!after.some((e) => e.kind === 'quarter-end' || e.kind === 'end') && !sim.finished);
    return { paid: paid!, after, sim };
  }

  it('is still his: the siren goes, he gets the ball, he has one kick and it counts, whatever it was for', () => {
    const [kinds, sides] = [new Set<string>(), new Set<string>()];
    let [far, near, scored] = [0, 0, 0];
    for (const foul of ['out', ...PAID] as const) {
      let n = 0;
      for (let seed = 1; seed <= 70 && n < 3; seed++) {
        // At once, while the ball is on its way back, and in the last quarter as well as the first.
        const got = onTheSiren(seed, (e) => (foul === 'out' ? e.kind === 'out' : e.foul === foul) && (seed % 3 !== 0 || e.quarter! > 1), [0, 12, 30][seed % 3]!);
        if (!got) continue;
        const { paid, after, sim } = got;
        const at = `${foul} on ${seed} at ${paid.tick}`;
        const order = after.map((e) => e.kind);
        const free = after.find((e) => e.kind === 'free')!;
        expect(order.filter((k) => k === 'time'), at).toHaveLength(1);
        expect(free, at).toBeDefined();
        expect(after.find((e) => e.kind === 'time')!.man, at).toBe(free.man);
        const shots = after.filter((e) => e.kind === 'shot');
        expect(shots, at).toHaveLength(1);
        expect([shots[0]!.man, shots[0]!.how], at).toEqual([free.man, 'set']);
        expect(order.some((k) => ['kick', 'handball', 'mark', 'gather', 'kick-in', 'throw-in', 'ball-up', 'bounce', 'foul'].includes(k)), at).toBe(false);
        // Into the goals he was kicking at when it was paid.
        const ends = endsIn(paid.quarter!);
        const score = after.find((e) => e.kind === 'goal' || e.kind === 'behind');
        if (score) {
          expect(score.at.x, at).toBeCloseTo(goalOf(free.side!, ends).x, 6);
          expect(after[after.length - 1]!.score, at).toEqual(score.score);
          scored++;
        }
        if (shots[0]!.chance) near++;
        else {
          // Out of range he has a go anyway, and gets nothing for it.
          expect(score, at).toBeUndefined();
          expect(shots[0]!.short, at).toBe(true);
          far++;
        }
        expect(sim.state.owed, at).toBe(false);
        kinds.add(foul);
        sides.add(`${free.side} ${attackDir(free.side!, ends)}`);
        n++;
      }
    }
    expect([...kinds].sort()).toEqual(['out', ...PAID].sort());
    // Both sides, both ways.
    expect(sides.size).toBe(4);
    expect(Math.min(far, near, scored)).toBeGreaterThan(2);
  });

  it('is one kick for a man already standing there with it, from a free or a mark, however far out', () => {
    let [free, mark] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) for (const kind of ['free', 'mark'] as const) {
      const sim = new AussieSim(local, mallee, seed);
      const st = sim.state;
      const far = (): boolean => st.events.some((e) => e.kind === kind && dist(e.at, goalOf(e.side!, st.ends)) > 50) && !st.carry?.setShot;
      if (!playTo(sim, far)) continue;
      const { by } = st.ball as { by: number };
      st.left = 1;
      const after: AussieEvent[] = [];
      while (!after.some((e) => e.kind === 'quarter-end')) {
        sim.step();
        after.push(...st.events);
      }
      expect(after.map((e) => e.kind).filter((k) => k !== 'swap')).toEqual(['time', 'shot', 'quarter-end']);
      expect(after[1]).toMatchObject({ man: by, chance: 0, short: true });
      if (kind === 'free') free++; else mark++;
    }
    expect(Math.min(free, mark)).toBeGreaterThan(5);
  });

  it('is nobody’s when he puts his last kick out on the full', () => {
    let n = 0;
    for (let seed = 1; seed <= 60 && n < 3; seed++) {
      const { events } = playOut(local, mallee, seed);
      events.forEach((e, i) => {
        if (e.kind !== 'out' || !e.full || !events.some((t) => t.kind === 'time' && t.quarter === e.quarter && t.tick < e.tick) || events.slice(0, i).some((t) => t.quarter === e.quarter && t.kind === 'foul' && t.tick > events.find((x) => x.kind === 'time' && x.quarter === e.quarter)!.tick)) return;
        expect(['quarter-end', 'end']).toContain(events[i + 1]!.kind);
        n++;
      });
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('the same free again', () => {
  it('from the seed, and from a seek into the middle of one', () => {
    const make = (seed: number): AussieSim => new AussieSim(local, mallee, seed);
    for (const seed of [2, 14]) {
      expect(playOut(local, mallee, seed).events).toEqual(playOut(local, mallee, seed).events);
      const live = new Runner(make, seed);
      const marks: { tick: number; picture: unknown }[] = [];
      while (!live.finished) {
        live.step();
        // The whistle, the wait for it, the ball in his hands, and the kick.
        const last = live.history.filter((e) => e.kind === 'foul').pop();
        if (last && [0, 20, 45, 80].includes(live.tick - last.tick)) marks.push({ tick: live.tick, picture: plain(live.cur) });
      }
      expect(marks.length).toBeGreaterThan(8);
      for (const m of [...marks].reverse()) {
        live.seek(m.tick);
        expect(plain(live.cur)).toEqual(m.picture);
      }
      expect(plain(replayTo(make, seed, marks[0]!.tick))).toEqual(marks[0]!.picture);
    }
  });

  it('from a link, one from before A3 with a knob in it that is gone', () => {
    const p = parseAussieHash('#aussielab?seed=7&home=bay&away=mallee&tick=1200&swaps=120.0.11,400.long&knobs=tackle.trap%3A20%2Cmark.attacker%3A34%2Ctackle.trapNear%3A4');
    expect(p).toMatchObject({ seed: 7, tick: 1200, knobs: { 'mark.attacker': 34 } });
    expect(Object.keys(p.knobs!)).toEqual(['mark.attacker']);
    expect(parseAussieHash('#aussielab?seed=7&knobs=tackle.trap%3A20').knobs).toBeUndefined();
    const l = new AussieLab(p);
    expect(l.tick).toBe(1200);
    expect(plain(new AussieLab(parseAussieHash(l.hash())).snap)).toEqual(plain(l.snap));
  });
});

describe('what a free kick looks and sounds like', () => {
  const at = { x: 60, y: 30 };
  const one = (foul: Foul, tick = 100): AussieEvent => ({ kind: 'foul', tick, quarter: 1, side: 'home', man: 3, other: 15, at, foul });

  it('has its name up over the ground, whose it is under that, and a sentence in the feed', () => {
    for (const foul of PAID) {
      const [up] = popupsIn([one(foul)], 105, teams, 'home');
      expect(up).toMatchObject({ text: `${FOUL_NAME[foul]}!`, size: 'word', tone: 'hot', man: 3 });
      expect(up!.sub).toBe(`Free kick, #${teams.home.men[3]!.num} ${teams.home.men[3]!.name}`);
      expect(popupsIn([one(foul)], 105, teams, 'away')[0]!.tone).toBe('cold');
      expect(plainLine(one(foul), teams)).toContain(FOUL_NAME[foul]);
    }
    const rushed: AussieEvent = { ...one('rushed'), kind: 'behind', man: null, rushed: true };
    expect(popupsIn([rushed], 105, teams)[0]).toMatchObject({ text: 'Rushed behind', sub: `${teams.away.men[3]!.name} gives up the point` });
  });

  it('is called in the box, whistled and signalled by the umpire, and on the board, every time in a match', () => {
    const [seed, sim] = [14, new AussieSim(local, mallee, 14)];
    const log: AussieEvent[] = [];
    const first = sim.snapshot();
    const stage = new Stage(first);
    let [paid, signalled, chips] = [0, 0, 0];
    let prev = first;
    let since = -1;
    let arm = false;
    while (!sim.finished) {
      sim.step();
      const s = sim.snapshot();
      if (sim.finished) break;
      log.push(...s.events);
      stage.see(s);
      stage.update(prev, s, 1);
      prev = s;
      if (s.events.some((e) => e.kind === 'foul')) {
        paid++;
        since = 0;
        arm = false;
        if (chipFor(s, teams, 'home').text === 'Free kick') chips++;
      }
      if (since < 0) continue;
      const { anim } = stage.bodies[24]!.picture;
      if (anim === 'markSignal') arm = true;
      if (++since === 26) {
        if (arm) signalled++;
        since = -1;
      }
    }
    expect(paid).toBeGreaterThan(4);
    expect(chips).toBe(paid);
    // He may be on the run when he blows it.
    expect(signalled / paid).toBeGreaterThan(0.7);
    const calls = new Commentary(teams, 'home', seed).calls(log, sim.snapshot());
    const heard = log.filter((e) => e.kind === 'foul' && calls.some((c) => c.of === e.tick && c.key.startsWith('foul:')));
    expect(heard.length / paid).toBeGreaterThan(0.7);
  });

  it('is counted for each side at full time', () => {
    const { sim, events } = playOut(local, mallee, 2);
    const days = teamDays(events);
    for (const side of ['home', 'away'] as const) expect(days[side].frees).toBe(events.filter((e) => e.kind === 'free' && e.side === side).length);
    const row = summaryModel(sim.snapshot(), events, teams, 'home').rows.find((r) => r.label === 'Free kicks')!;
    expect([row.home, row.away]).toEqual([String(days.home.frees), String(days.away.frees)]);
    expect(days.home.frees + days.away.frees).toBeGreaterThan(3);
  });
});
