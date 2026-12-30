// A2: a match of four quarters. The clock and the sirens, the change of ends, the breaks, what a coach can do in
// one, the ball-up, and that all of it comes back the same from a seed, a seek and a link.
import { describe, expect, it, vi } from 'vitest';
import { Runner, replayTo } from '../../../src/match/core/engine';
import { boardOf } from '../../../src/match/aussie/board';
import { atBreak, breakName, breakOver, lastSiren, matchLength, toGo } from '../../../src/match/aussie/clock';
import { attackDir, endsIn, goalOf, upfield } from '../../../src/match/aussie/ground';
import type { SwapInput } from '../../../src/match/aussie/inputs';
import { AUSSIE } from '../../../src/match/aussie/knobs';
import { AussieLab, parseAussieHash, flagParams } from '../../../src/match/aussie/lab/controller';
import { playOut } from '../../../src/match/aussie/measure';
import { bounceSpot } from '../../../src/match/aussie/restarts';
import { SPOTS, TEAMS } from '../../../src/match/aussie/sheets';
import { AussieSim } from '../../../src/match/aussie/sim';
import { points, type AussieEvent, type AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { bannerAt } from '../../../src/match/aussie/view/hud/banners';
import { breakModel, quarterModel } from '../../../src/match/aussie/view/hud/breakCard';
import { popupsIn } from '../../../src/match/aussie/view/hud/popups';
import { boardModel } from '../../../src/match/aussie/view/hud/scoreboard';
import { Commentary, matchReport } from '../../../src/match/aussie/words';
import { eventsTo, teams, ticksOf } from './match';

vi.setConfig({ testTimeout: 40_000 });
const local = TEAMS.local!;
const mallee = TEAMS.mallee!;
const SEEDS = [1, 2, 3, 5];
const swing: SwapInput = { tick: 0, side: 'home', a: 0, b: 11 };
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v));
const lab = (seed: number): AussieLab => new AussieLab({ seed, home: 'local', away: 'mallee', tick: 0, swaps: [] });
const breaks = (seed: number): AussieSnapshot[] => ticksOf(seed).filter((s) => s.events.some((e) => e.kind === 'quarter-end'));
/** On to the nth break, with the card up. */
const toBreak = (l: AussieLab, n = 1): void => { for (let i = 0; i < n; i++) { l.runner.skipUntil((s) => !atBreak(s)); l.runner.skipUntil(atBreak); } };

describe('four quarters', () => {
  it('are played in order, two minutes each on the clock, from a bounce in the middle to a siren', () => {
    for (const seed of SEEDS) {
      const all = ticksOf(seed);
      const order = eventsTo(seed).filter((e) => ['quarter-start', 'quarter-end', 'end'].includes(e.kind));
      expect(order.map((e) => [e.kind, e.quarter])).toEqual([
        ['quarter-end', 1], ['quarter-start', 2], ['quarter-end', 2], ['quarter-start', 3], ['quarter-end', 3], ['quarter-start', 4], ['end', 4],
      ]);
      for (const q of [1, 2, 3, 4]) {
        const mine = all.filter((s) => s.clock!.quarter === q);
        expect(mine[0]!.clock).toMatchObject({ quarters: 4, left: 120 });
        // It never goes back up, never loses more than a tick, and gets to nothing.
        for (let i = 1; i < mine.length; i++) {
          const gone = mine[i - 1]!.clock!.left - mine[i]!.clock!.left;
          expect(gone).toBeGreaterThanOrEqual(0);
          expect(gone).toBeLessThan(0.051);
        }
        expect(mine[mine.length - 1]!.clock!.left).toBe(0);
        const first = eventsTo(seed).filter((e) => e.quarter === q).find((e) => e.kind === 'bounce' || e.kind === 'kick')!;
        expect([first.kind, first.at]).toEqual(['bounce', { x: 50, y: 38 }]);
      }
      expect(all[all.length - 1]!.finished).toBe(true);
    }
  });

  it('add up: what was kicked in each is the score, and the scores never start again', () => {
    for (const seed of SEEDS) {
      for (const s of ticksOf(seed)) {
        expect(s.byQuarter).toHaveLength(s.clock!.quarter);
        for (const side of ['home', 'away'] as const) {
          expect(s.byQuarter!.reduce((n, q) => ({ goals: n.goals + q[side].goals, behinds: n.behinds + q[side].behinds }), { goals: 0, behinds: 0 })).toEqual(s.score[side]);
        }
      }
      // Each quarter's own, against the log.
      const end = ticksOf(seed)[ticksOf(seed).length - 1]!;
      end.byQuarter!.forEach((q, i) => {
        for (const side of ['home', 'away'] as const) for (const [kind, n] of [['goal', q[side].goals], ['behind', q[side].behinds]] as const) {
          expect(eventsTo(seed).filter((e) => e.kind === kind && e.side === side && e.quarter === i + 1)).toHaveLength(n);
        }
      });
    }
  });

  it('can be one, or two of another length, by the knobs', () => {
    const l = new AussieLab({ seed: 3, home: 'local', away: 'mallee', tick: 0, swaps: [] });
    AUSSIE.match.quarters = 1;
    try {
      l.runner.skipUntil((s) => s.finished);
      expect(l.snap.byQuarter).toHaveLength(1);
      expect(l.runner.history.some((e) => e.kind === 'quarter-end')).toBe(false);
    } finally {
      AUSSIE.match.quarters = 4;
    }
  });

  it('are a draw when nobody is in front at the last siren: no more time, and nobody to cheer', () => {
    const sim = new AussieSim(local, mallee, 2);
    const st = sim.state;
    while (st.quarter < 4 || st.left > 1) sim.step();
    st.score.away = { ...st.score.home };
    const events: AussieEvent[] = [];
    while (!sim.finished) {
      sim.step();
      if (!sim.finished) events.push(...st.events);
    }
    const last = events[events.length - 1]!;
    expect([last.kind, last.quarter]).toEqual(['end', 4]);
    expect(points(last.score!.home)).toBe(points(last.score!.away));
    expect(st.men.some((m) => m.act?.kind === 'mob' || m.act?.kind === 'gutted')).toBe(false);
  });
});

describe('changing ends', () => {
  it('happens at every break, for both sides, and the picture says so from the siren', () => {
    for (const seed of SEEDS) for (const s of ticksOf(seed)) {
      const { quarter } = s.clock!;
      const ends = endsIn(s.phase === 'interval' ? quarter + 1 : quarter);
      expect(s.attack).toEqual({ home: attackDir('home', ends), away: attackDir('away', ends) });
    }
  });

  it('puts every score at the end that side is kicking to, in every quarter', () => {
    const n = { home: [0, 0, 0, 0], away: [0, 0, 0, 0] };
    for (let seed = 1; seed <= 8; seed++) for (const e of seed <= 3 ? eventsTo(seed) : playOut(local, mallee, seed).events) {
      if ((e.kind !== 'goal' && e.kind !== 'behind') || !e.side) continue;
      expect(e.at.x, `${e.kind} to ${e.side} in ${e.quarter}`).toBeCloseTo(goalOf(e.side, endsIn(e.quarter!)).x, 6);
      n[e.side][e.quarter! - 1]!++;
    }
    for (const side of ['home', 'away'] as const) expect(Math.min(...n[side]), side).toBeGreaterThan(2);
  });

  it('turns the whole match round: kicks, carries, leads, kick-ins, shape and the men on the bounce', () => {
    const n = [1, 2, 3, 4].map(() => ({ kicks: 0, forward: 0, kickIns: 0, shots: 0, spots: 0, off: 0, carried: 0, leads: 0, leading: 0 }));
    for (let seed = 1; seed <= 6; seed++) {
      const sim = new AussieSim(local, mallee, seed);
      const st = sim.state;
      while (!sim.finished) {
        sim.step();
        if (sim.finished || st.phase.kind === 'interval') continue;
        const ends = endsIn(st.quarter);
        const q = n[st.quarter - 1]!;
        expect(st.ends).toBe(ends);
        for (const e of st.events) {
          if (e.kind === 'kick' && st.ball.kind === 'flight') {
            q.kicks++;
            if (upfield(e.side!, st.ball.to, ends) > upfield(e.side!, st.ball.from, ends)) q.forward++;
          }
          if (e.kind === 'shot') {
            q.shots++;
            // After the siren a man has his kick from wherever he is.
            if (e.chance) expect(upfield(e.side!, e.at, ends)).toBeGreaterThan(55);
          }
          if (e.kind === 'kick-in') {
            q.kickIns++;
            expect(upfield(e.side!, e.at, ends)).toBeLessThan(6);
          }
          if (e.kind === 'bounce') for (const m of st.men) {
            q.spots++;
            if (Math.hypot(m.body.pos.x - bounceSpot(m, ends).x, m.body.pos.y - bounceSpot(m, ends).y) > AUSSIE.passage.near) q.off++;
          }
        }
        if (st.phase.kind === 'play' && st.ball.kind === 'held' && !st.carry!.protectedMark && !st.wrap) {
          const m = st.men[st.ball.by]!;
          q.carried += m.body.vel.x * attackDir(m.side, ends);
        }
        for (const m of st.men) if (m.lead) {
          q.leads++;
          if (upfield(m.side, m.body.pos, ends) > 40) q.leading++;
        }
      }
    }
    n.forEach((q, i) => {
      const at = `Q${i + 1}`;
      expect(q.forward / q.kicks, `kicks in ${at}`).toBeGreaterThan(0.85);
      expect(q.carried, `carries in ${at}`).toBeGreaterThan(0);
      expect(q.leading / q.leads, `leads in ${at}`).toBeGreaterThan(0.6);
      expect(Math.min(q.kickIns, q.shots), at).toBeGreaterThan(2);
      expect(q.off / q.spots, `men on the bounce in ${at}`).toBeLessThan(0.05);
    });
  });

  it('gives neither end the better of it', () => {
    const got = { right: 0, left: 0 };
    for (let seed = 1; seed <= 30; seed++) for (const e of playOut(TEAMS.even!, TEAMS.even2!, seed).events) {
      if (e.kind === 'goal' || e.kind === 'behind') got[e.at.x > 50 ? 'right' : 'left'] += e.kind === 'goal' ? 6 : 1;
    }
    // It is 49 to 51 over six hundred. Thirty can be a few points out by luck, and a side running the wrong way is not a few points.
    expect(got.right / (got.right + got.left)).toBeGreaterThan(0.38);
    expect(got.right / (got.right + got.left)).toBeLessThan(0.62);
  });

  it('is done on foot, and in time for the bounce', () => {
    for (const seed of SEEDS) {
      const all = ticksOf(seed);
      const starts = all.filter((s) => s.events.some((e) => e.kind === 'quarter-start'));
      expect(starts).toHaveLength(3);
      for (const s of starts) {
        const there = s.men.filter((m) => {
          const spot = bounceSpot({ ...m, spot: m.spot } as unknown as Parameters<typeof bounceSpot>[0], endsIn(s.clock!.quarter));
          return Math.hypot(m.at.x - spot.x, m.at.y - spot.y) < 4;
        });
        expect(there.length, `seed ${seed} Q${s.clock!.quarter}`).toBeGreaterThanOrEqual(23);
      }
    }
  });
});

describe('the siren', () => {
  it('lets a man with a mark, or a ball already kicked, have the one shot at every break, and no more', () => {
    const seen = new Set<string>();
    let scored = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { events } = playOut(local, mallee, seed);
      for (const time of events.filter((e) => e.kind === 'time')) {
        const after = events.filter((e) => e.tick > time.tick && e.quarter === time.quarter);
        const kicks = after.filter((e) => e.kind === 'shot').length;
        expect(kicks).toBeLessThanOrEqual(1);
        // Nobody else gets a touch.
        expect(after.some((e) => ['kick', 'handball', 'mark', 'gather', 'kick-in', 'throw-in', 'bounce', 'ball-up'].includes(e.kind))).toBe(false);
        const last = after.filter((e) => e.kind === 'quarter-end' || e.kind === 'end');
        expect(last).toHaveLength(1);
        expect((last[0]!.tick - time.tick) / 20, `seed ${seed}`).toBeLessThan(15);
        const got = after.find((e) => e.kind === 'goal' || e.kind === 'behind');
        if (got) {
          expect(last[0]!.score).toEqual(got.score);
          scored++;
        }
        seen.add(time.quarter! < 4 ? (kicks ? 'set at a break' : 'in the air at a break') : 'at the last');
      }
    }
    expect(seen).toContain('set at a break');
    expect(seen).toContain('at the last');
    expect(scored).toBeGreaterThan(5);
  });

  it('stops the clock, and play, until the next bounce', () => {
    for (const s of ticksOf(2)) if (s.phase === 'interval') {
      expect(s.clock).toMatchObject({ left: 0, running: false });
      expect([s.contest, s.shot, s.possession, s.restart]).toEqual([null, null, null, null]);
      expect(s.ball.kind).toBe('loose');
      expect(s.events.every((e) => e.kind === 'quarter-end' || e.kind === 'swap')).toBe(true);
    }
  });

  it('tells the time: which break it is, how long there is to go, and when there is no more to come', () => {
    expect([1, 2, 3, 4].map((q) => breakName(q, 4))).toEqual(['Quarter time', 'Half time', 'Three-quarter time', 'Full time']);
    expect([breakName(1, 2), breakName(1, 1)]).toEqual(['Half time', 'Full time']);
    expect(matchLength()).toBe(480);
    const c = (quarter: number, left: number) => ({ quarter, quarters: 4, left, running: true });
    expect([toGo(c(1, 120)), toGo(c(3, 30)), toGo(c(4, 9))]).toEqual([480, 150, 9]);
    expect([lastSiren(c(2, 0)), lastSiren(c(4, 0)), lastSiren(c(4, 0.05)), lastSiren(null)]).toEqual([false, true, false, false]);
  });
});

describe('a break', () => {
  it('is a stoppage: a swap that was waiting goes in on the siren', () => {
    const at = breaks(2)[0]!.tick;
    // The last stoppage before it, so nothing else can have taken it.
    const stop = Math.max(...ticksOf(2).filter((s) => s.tick < at && s.phase !== 'play' && s.phase !== 'bounce').map((s) => s.tick), 0);
    const { events } = playOut(local, mallee, 2, [{ ...swing, tick: stop + 5 }]);
    const swap = events.find((e) => e.kind === 'swap')!;
    expect(swap.tick).toBe(events.find((e) => e.kind === 'quarter-end')!.tick);
    expect(swap.quarter).toBe(1);
  });

  it('takes as many swaps as the coach likes, one after another, and has them all set for the bounce', () => {
    const l = lab(3);
    toBreak(l);
    expect(l.snap.clock).toMatchObject({ quarter: 1, left: 0 });
    const before = l.board('home');
    for (const [a, b] of [[0, 11], [4, 5], [2, 8]] as const) {
      expect(l.swap(a, b)).toBeNull();
      expect(l.pending()).toBeNull();
      expect([l.board('home').indexOf(a), l.board('home').indexOf(b)]).toEqual([before.indexOf(b), before.indexOf(a)]);
    }
    expect(atBreak(l.snap)).toBe(true);
    // A call can be made in one, too, and is on for the bounce.
    expect(l.call('extra')).toBeNull();
    l.startQuarter();
    expect(l.runner.playing).toBe(true);
    l.runner.skipUntil((s) => s.events.some((e) => e.kind === 'bounce'));
    expect(l.calling()).toBe('extra');
    const men = l.snap.men.filter((m) => m.side === 'home');
    for (const m of men) {
      const spot = bounceSpot(m as unknown as Parameters<typeof bounceSpot>[0], -1);
      expect(Math.hypot(m.at.x - spot.x, m.at.y - spot.y), `${m.name} at ${SPOTS[m.spot]!.name}`).toBeLessThan(AUSSIE.passage.near);
    }
    // And the link has every one of them.
    const again = new AussieLab(parseAussieHash(l.hash()));
    expect(plain(again.snap)).toEqual(plain(l.snap));
    expect(plain(new AussieLab(flagParams(l.flag())!).snap)).toEqual(plain(l.snap));
  });

  it('is on to the last tick of it at the button, and the next quarter starts on the one after', () => {
    const l = lab(1);
    for (const q of [1, 2, 3]) {
      l.runner.skipUntil(atBreak);
      expect(l.snap.clock!.quarter).toBe(q);
      const over = breakOver(l.snap);
      l.startQuarter();
      expect(l.tick).toBe(over - 1);
      expect([atBreak(l.runner.cur), atBreak(l.runner.prev)]).toEqual([false, false]);
      l.step();
      expect(l.snap.events.map((e) => e.kind)).toEqual(['quarter-start', 'passage']);
    }
    // Anywhere else the button does nothing.
    const { tick } = l;
    l.startQuarter();
    expect(l.tick).toBe(tick);
  });

  it('leaves a call on, with what is left of it', () => {
    for (const call of ['slow', 'extra', 'long'] as const) {
      const at = breaks(1)[0]!.tick;
      const sim = new AussieSim(local, mallee, 1, [{ tick: at - 20, side: 'home', a: 0, b: 0, call }]);
      while (sim.state.quarter < 2) sim.step();
      expect(sim.state.calls.home).toMatchObject({ kind: call, left: call === 'long' ? AUSSIE.call.entries : null });
      if (call !== 'extra') continue;
      // He is behind the ball at the new end.
      const man = sim.state.men[sim.state.calls.home!.man!]!;
      while (sim.state.phase.kind !== 'play') sim.step();
      for (let i = 0; i < 200; i++) sim.step();
      expect(upfield('home', man.body.pos, sim.state.ends)).toBeLessThan(60);
    }
  });

  it('shows what was kicked in each quarter, which way next, and what he has changed', () => {
    const l = lab(1);
    toBreak(l, 2);
    l.call('slow');
    l.swap(0, 11);
    const s = l.snap;
    const m = breakModel(s, l.runner.history, l.teams, 'home', l.calling());
    expect(m).toMatchObject({ name: 'Half time', start: 'Start Q3', way: { right: true, text: 'You kick right in the third quarter' } });
    expect(m.notes[0]).toContain('Walsh forward, Hogan back');
    expect(m.notes[1]).toBe('Slow it down stays on.');
    const q = quarterModel(s, l.teams);
    expect(q.heads).toEqual(['Q1', 'Q2', 'Q3', 'Q4']);
    expect(q.now).toBe(1);
    for (const r of q.rows) {
      expect(r.cells.slice(2)).toEqual(['–', '–']);
      expect(r.cells.slice(0, 2)).toEqual(s.byQuarter!.map((x) => `${x[r.side].goals}.${x[r.side].behinds}`));
      expect(r.total).toBe(points(s.score[r.side]));
    }
    expect(boardModel(s, l.teams, 'home')).toMatchObject({ period: 'Half time', time: '', home: { right: true }, away: { right: false } });
    toBreak(l);
    expect(breakModel(l.snap, l.runner.history, l.teams, 'home', null)).toMatchObject({ name: 'Three-quarter time', way: { right: false, text: 'You kick left in the last quarter' }, start: 'Start Q4' });
  });

  it('is called in the box and put up over the ground, each with its own name', () => {
    for (const seed of SEEDS) {
      const log = eventsTo(seed);
      const calls = new Commentary(teams, 'home', seed).calls(log, ticksOf(seed)[ticksOf(seed).length - 1]!);
      for (const e of log.filter((x) => x.kind === 'quarter-end' || x.kind === 'quarter-start')) {
        const line = calls.find((c) => c.of === e.tick && c.who === 'call');
        expect(line?.key, `${e.kind} ${e.quarter} on ${seed}`).toMatch(new RegExp(`^${e.kind}`));
        if (e.quarter === 4) expect(line!.key).toBe('quarter-start:last');
        if (e.kind !== 'quarter-end') continue;
        const up = popupsIn(log, e.tick + 5, teams).pop()!;
        expect(`${up.text} ${up.sub}`).toContain(breakName(e.quarter!, 4));
        expect(bannerAt(log, e.tick + 50, teams)?.title).toContain(`(${points(e.score!.home)})`);
      }
    }
  });
});

describe('a ball-up', () => {
  it('is only ever for a man held with the ball under him, long enough to see, with the clock going', () => {
    let n = 0;
    let tackles = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const sim = new AussieSim(local, mallee, seed);
      let held = 0;
      let was: AussieEvent | null = null;
      while (!sim.finished) {
        const wrap = sim.state.wrap;
        sim.step();
        if (sim.finished) break;
        held = sim.state.wrap ? held + 1 : held;
        for (const e of sim.state.events) {
          if (e.kind === 'tackle') {
            tackles++;
            if (e.trapped) {
              expect(wrap).toMatchObject({ trapped: true, tackler: e.man, carrier: e.other });
              expect(held).toBeGreaterThanOrEqual(20);
              expect(sim.snapshot()).toMatchObject({ phase: 'dead', reason: 'held', restart: { kind: 'ball-up' } });
              was = e;
            }
            held = 0;
          }
          if (e.kind === 'ball-up') {
            expect(was).not.toBeNull();
            const s = sim.snapshot();
            expect(s.phase).toBe('ball-up');
            expect(s.ball).toMatchObject({ kind: 'air', what: 'bounce', from: e.at, to: e.at, by: null });
            was = null;
            n++;
          }
          // Two men go up for it, one of each side, and somebody wins it.
          if (e.kind === 'tap' && was === null && sim.state.restart.kind === 'ball-up') expect(sim.state.men[e.man!]!.side).toBe(e.side);
          if (e.kind === 'quarter-end' || e.kind === 'end') was = null;
        }
      }
    }
    expect(n / 12).toBeGreaterThan(0.8);
    // §5.4 has it at 12 in a hundred, and 14 more for a man who has had no chance to be rid of it. It was a tenth of what was not got away until A3.
    expect(n / tackles).toBeLessThan(0.26);
  });

  it('is a stoppage a swap can go in at, and nobody is sent back to the middle for it', () => {
    let seen = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const held = playOut(local, mallee, seed).events.find((e) => e.trapped);
      if (!held) continue;
      const sim = new AussieSim(local, mallee, seed, [{ ...swing, tick: held.tick }]);
      while (sim.tick < held.tick + 1 || sim.state.phase.kind === 'dead') sim.step();
      if (sim.state.phase.kind !== 'ball-up') continue;
      expect(boardOf(sim.snapshot().men, 'home')[SPOTS.findIndex((s) => s.name === 'Full forward')]).toBe(0);
      const { at } = sim.state.restart as { at: { x: number; y: number } };
      expect(Math.hypot(at.x - held.at.x, at.y - held.at.y)).toBeLessThan(AUSSIE.ballUp.inFrom + 0.5);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });
});

describe('the same match again', () => {
  const swaps: SwapInput[] = [{ ...swing, tick: 500 }, { tick: 3000, side: 'home', a: 0, b: 0, call: 'slow' }];

  it('from the seed and the coach\'s list, break by break', () => {
    const [a, b] = [playOut(local, mallee, 9, swaps), playOut(local, mallee, 9, swaps)];
    expect(b.events).toEqual(a.events);
    expect(plain(b.sim.snapshot())).toEqual(plain(a.sim.snapshot()));
  });

  it('from a seek, back over a siren and on again, in every quarter and every break', () => {
    const make = (seed: number) => new AussieSim(local, mallee, seed, swaps);
    const live = new Runner(make, 9);
    const marks: { tick: number; picture: unknown }[] = [];
    let quarter = 0;
    while (!live.finished) {
      live.step();
      const { clock, phase, tick } = live.cur;
      if (clock!.quarter !== quarter || (phase === 'interval' && marks[marks.length - 1]!.tick < tick - 200)) {
        quarter = clock!.quarter;
        marks.push({ tick, picture: plain(live.cur) });
      }
    }
    expect(marks.length).toBeGreaterThanOrEqual(7);
    for (const m of [...marks].reverse()) {
      live.seek(m.tick);
      expect(plain(live.cur)).toEqual(m.picture);
      expect(plain(replayTo(make, 9, m.tick))).toEqual(m.picture);
    }
  });

  it('from a link of before there were quarters: every part of it still reads', () => {
    const p = parseAussieHash('#aussielab?seed=7&home=bay&away=mallee&tick=1200&swaps=120.0.11,300.x,400.long,520.drop&knobs=mark.attacker%3A34');
    expect(p).toMatchObject({ seed: 7, home: 'bay', away: 'mallee', tick: 1200, knobs: { 'mark.attacker': 34 } });
    const l = new AussieLab(p);
    expect(l.tick).toBe(1200);
    expect(parseAussieHash(l.hash())).toEqual(p);
  });
});

describe('the paper', () => {
  it('says when by the quarter, and a swap made at a break by its name', () => {
    const l = lab(2);
    toBreak(l, 2);
    l.swap(0, 11);
    l.runner.skipUntil((s) => s.finished);
    const story = matchReport(l.runner.history, l.teams, 'home', l.snap).lines.join(' ');
    expect(story).toContain('at half time');
    expect(story).not.toMatch(/ minute\b/);
  });
});
