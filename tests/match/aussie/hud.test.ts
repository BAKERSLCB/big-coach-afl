import { beforeAll, describe, expect, it } from 'vitest';
import { dist } from '../../../src/match/core/vec';
import { ARC, goalOf } from '../../../src/match/aussie/ground';
import { AussieLab } from '../../../src/match/aussie/lab/controller';
import { AUSSIE } from '../../../src/match/aussie/knobs';
import { points, type AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { bannerAt } from '../../../src/match/aussie/view/hud/banners';
import { candidates, gain, matchUps, netOf, ruckLoss, swapKey, verdict, type Bench, type Trouble } from '../../../src/match/aussie/view/hud/coach';
import { isOver } from '../../../src/match/aussie/view/hud/host';
import { dotsAt, mapScale } from '../../../src/match/aussie/view/hud/minimap';
import { askPace, offerFor } from '../../../src/match/aussie/view/hud/offer';
import { popupAt, popupsIn } from '../../../src/match/aussie/view/hud/popups';
import { receiptAt } from '../../../src/match/aussie/view/hud/receipts';
import { boardModel } from '../../../src/match/aussie/view/hud/scoreboard';
import { angleWords, shotModel } from '../../../src/match/aussie/view/hud/shotCard';
import { summaryModel } from '../../../src/match/aussie/view/hud/summary';
import { tagsFor } from '../../../src/match/aussie/view/hud/tags';
import { daysOf, firstBoard, movesOf, teamDays, told } from '../../../src/match/aussie/view/hud/tally';
import { tickerModel } from '../../../src/match/aussie/view/hud/ticker';
import { eventsTo, teams, ticksOf } from './match';

const SEEDS = [1, 2, 3, 5, 44];
const lab = (seed: number): AussieLab => new AussieLab({ seed, home: 'local', away: 'mallee', tick: 0, swaps: [] }, () => {});
const last = (seed: number): AussieSnapshot => ticksOf(seed)[ticksOf(seed).length - 1]!;

// Played here, so the first test to want them is not the one that runs out of time.
beforeAll(() => SEEDS.forEach((seed) => ticksOf(seed)), 30_000);

describe('what goes up over the play', () => {
  it('is at most twenty-five words in a match, with none for a plain mark, tackle or kick', () => {
    for (const seed of SEEDS) {
      const events = eventsTo(seed);
      const up = popupsIn(events, Infinity, teams, 'home');
      expect(up.length, `seed ${seed}`).toBeLessThanOrEqual(25);
      for (const p of up) expect(p.text).not.toMatch(/^(mark|tackle|kick|handball)/i);
      expect(up.filter((p) => p.text === 'Goal!')).toHaveLength(events.filter((e) => e.kind === 'goal').length);
    }
  });

  it('never says a thing before the picture has shown it, and says the same after a seek', () => {
    for (const seed of SEEDS) {
      const all = eventsTo(seed);
      for (const goal of all.filter((e) => e.kind === 'goal')) {
        // The sim is a tick ahead of the picture; its log already has the goal in it.
        expect(popupAt(all, goal.tick - 0.5, teams)?.text).not.toBe('Goal!');
        expect(popupAt(all, goal.tick + 5, teams)?.text).toBe('Goal!');
        expect(bannerAt(all, goal.tick + 5, teams)).toBeNull();
        expect(popupAt(eventsTo(seed, goal.tick + 5), goal.tick + 5, teams)).toEqual(popupAt(all, goal.tick + 5, teams));
      }
    }
  });

  it('names the man with it, or the man it is going to, and never both', () => {
    let to = 0;
    for (const s of ticksOf(1)) {
      const t = tagsFor(s);
      expect(t.has !== null && t.to !== null).toBe(false);
      if (t.has !== null) expect(s.ball.kind === 'held' && s.ball.by).toBe(t.has);
      if (t.to !== null) to++;
    }
    expect(to).toBeGreaterThan(50);
  });

  it('keeps a line of the call back until the picture is there', () => {
    const calls = [{ tick: 100, text: 'Early', weight: 1 as const, who: 'call' as const }, { tick: 110, text: 'Big', weight: 4 as const, who: 'call' as const }];
    expect(tickerModel(calls, 1, 99)).toBeNull();
    expect(tickerModel(calls, 1, 105)?.text).toBe('Early');
    expect(tickerModel(calls, 1, 112)).toMatchObject({ text: 'Big', big: true });
  });
});

describe('the scoreboard', () => {
  const at = (clock: Partial<AussieSnapshot['clock']>, s = ticksOf(1)[0]!): ReturnType<typeof boardModel> => boardModel({ ...s, clock: { quarter: 1, quarters: 1, left: 252, running: true, ...clock } }, teams, 'home');
  it('has the clock alone in a match of one quarter, and names the quarter in one of four', () => {
    expect(at({})).toMatchObject({ period: '', time: '4:12', chip: { text: 'Centre bounce' } });
    expect(at({ left: 8.4 }).time).toBe('8.4');
    expect(at({ quarter: 3, quarters: 4, left: 83 })).toMatchObject({ period: 'Q3', time: '1:23' });
  });

  it('says the siren has gone while somebody still has his kick, and full time once nobody has', () => {
    const s = ticksOf(1).find((x) => x.shot)!;
    expect(at({ left: 0, running: false }, s)).toMatchObject({ period: 'Siren', time: '', chip: { text: 'Set shot' } });
    expect(at({ left: 0, running: false }, { ...s, shot: null, phase: 'dead', reason: 'time' })).toMatchObject({ period: 'Full time', time: '', chip: { text: '' } });
    for (const seed of SEEDS) {
      const whole = ticksOf(seed);
      const end = whole.find((x) => x.events.some((e) => e.kind === 'end'))!;
      expect(isOver(whole[end.tick - 1]!)).toBe(false);
      // Said on the siren, and still said while they shake hands.
      for (const x of whole.slice(end.tick)) expect(boardModel(x, teams, 'home').period).toBe('Full time');
      expect(last(seed).tick - end.tick).toBeGreaterThan(60);
    }
  });

  it('adds up, and says how far out a set shot is the same way the card does', () => {
    let seen = 0;
    for (const seed of SEEDS) for (const s of ticksOf(seed)) {
      const b = boardModel(s, teams, 'home');
      expect(Number(b.home.total)).toBe(s.score.home.goals * 6 + s.score.home.behinds);
      const shot = shotModel(s, teams);
      if (!shot || s.phase === 'dead') continue;
      expect(b.chip).toMatchObject({ text: 'Set shot', small: `${shot.metres} m` });
      seen++;
    }
    expect(seen).toBeGreaterThan(200);
    expect([angleWords(30, 0), angleWords(5, 30)]).toEqual(['dead in front', 'tight angle']);
  });
});

describe('the magnet board', () => {
  it('owns up to both ends of every swap', () => {
    const host = lab(1);
    for (let p = 0; p < 12; p++) for (const c of candidates(host, p)) {
      const n = netOf(c.preview);
      const { text, tone } = verdict(n);
      // One end alone is never the whole of it.
      expect(text).toMatch(/both ends|as it is|So do they|Costs you a target|Locks up/);
      if ((n.yours ?? 0) >= 2 && (n.theirs ?? 0) <= -2) expect(tone).toBe('good');
      if ((n.yours ?? 0) <= -2 && (n.theirs ?? 0) >= 2) expect(tone).toBe('bad');
      if ((n.yours ?? 0) >= 2 && (n.theirs ?? 0) >= 2) expect(tone).toBe('even');
    }
  });

  it('has all eight one on ones, with the numbers a swap starts from', () => {
    const host = lab(1);
    const all = matchUps(host);
    expect(all.filter((m) => m.forwardIsOurs)).toHaveLength(4);
    expect(new Set(all.map((m) => m.spot)).size).toBe(8);
    for (const m of all) {
      const other = host.board('home').find((p) => p !== m.place)!;
      const e = host.preview(m.place, other).ends[0]!;
      expect(e.before).toBe(m.chance);
    }
  });
});

describe('the bench', () => {
  /** A match with the bench listened to, or not: what it put to him, and what he won by. */
  const coached = (seed: number, take: boolean): { put: { swap: Bench; s: AussieSnapshot; trouble: Trouble | null }[]; margin: number } => {
    const host = lab(seed);
    const { runner } = host;
    const put: { swap: Bench; s: AussieSnapshot; trouble: Trouble | null }[] = [];
    const said: string[] = [];
    while (!runner.finished) {
      runner.step();
      const s = runner.cur;
      if (s.phase !== 'dead' || s.phaseAt === put[put.length - 1]?.s.phaseAt) continue;
      const o = offerFor(host, s, runner.history, s.tick, said);
      if (!o) continue;
      // Nothing said while the goal is still going up.
      expect(offerFor(host, s, runner.history, s.phaseAt, said)).toBeNull();
      said.push(swapKey(o.swap.ours, o.swap.place));
      put.push({ swap: o.swap, s, trouble: o.trouble });
      if (take) host.swap(o.swap.ours, o.swap.place);
    }
    return { put, margin: points(runner.cur.score.home) - points(runner.cur.score.away) };
  };

  it('speaks at dead balls, a few times a match at most, with a reason and a fair swap, and never says it twice', () => {
    let asked = 0;
    for (const seed of SEEDS) {
      const { put } = coached(seed, false);
      for (const { swap, s, trouble } of put) {
        const down = points(s.score.away) - points(s.score.home);
        if (trouble) {
          expect(trouble.marks >= 3 || trouble.goals >= 2).toBe(true);
          expect(s.men[trouble.rival]!.opponent).toBe(trouble.ours);
        } else {
          expect(down).toBeGreaterThan(6);
          expect(s.clock!.left).toBeLessThanOrEqual(AUSSIE.match.length / 2);
        }
        // It does something about whatever it is for, costs next to nothing over the two ends, and leaves the ruck alone.
        const { yours, theirs } = swap.net;
        expect(swap.how === 'back' && down > 0 ? yours : -theirs!).toBeGreaterThanOrEqual(2);
        expect(gain(swap.net)).toBeGreaterThanOrEqual(-3);
        expect(ruckLoss(swap.preview)).toBe(0);
        expect(s.clock!.left).toBeGreaterThanOrEqual(25);
      }
      expect(put.length, `seed ${seed}`).toBeLessThanOrEqual(4);
      expect(new Set(put.map((x) => swapKey(x.swap.ours, x.swap.place))).size).toBe(put.length);
      asked += put.length;
    }
    expect(asked).toBeGreaterThan(0);
  }, 20_000);

  // Sixteen matches only catch advice that throws games away. Over 507 (seeds 500 up, every offer taken) it
  // cost 1.4 points a match, give or take 1.3: a small price, and not nothing.
  it('does not throw matches away for him', () => {
    const changes: number[] = [];
    for (let seed = 1; seed <= 16; seed++) {
      const heard = coached(seed, true);
      if (heard.put.length) changes.push(heard.margin - coached(seed, false).margin);
    }
    expect(changes.length).toBeGreaterThan(3);
    const mean = changes.reduce((a, c) => a + c, 0) / changes.length;
    const spread = Math.sqrt(changes.reduce((a, c) => a + (c - mean) ** 2, 0) / (changes.length - 1));
    expect(mean).toBeGreaterThan(-1.96 * spread / Math.sqrt(changes.length));
  }, 30_000);

  it('gives the coach his seconds before the ball goes up', () => {
    // 30 ticks are 1.5 s of match: slowed to a quarter, they take the six.
    expect(askPace(30, 6000, 1)).toBeCloseTo(0.25);
    expect(askPace(30, 6000, 2)).toBeCloseTo(0.125);
    expect(askPace(400, 6000, 1)).toBe(1);
  });
});

describe('what a move has done', () => {
  it('is told once it has had a go, at both ends, and again at full time', () => {
    const host = lab(5);
    host.swap(0, 11);
    while (!host.runner.finished) host.runner.step();
    const past = host.runner.history;
    // Made before the first bounce: it is in the log if the sim put it there, and on the front of it if not.
    const log = past.some((e) => e.kind === 'swap' && e.tick === 0) ? past : [...firstBoard(host.inputs(), host.teams), ...past];
    expect(movesOf(log, host.teams, 'home')).toHaveLength(1);
    const early = Array.from({ length: 800 }, (_, t) => receiptAt(log, t, host.teams, 'home')).filter(Boolean);
    expect(early).toHaveLength(0);
    const up = Array.from({ length: host.runner.cur.tick }, (_, t) => receiptAt(log, t, host.teams, 'home')).filter((r) => r !== null);
    expect(new Set(up.map((r) => r.tick)).size).toBe(1);
    const slip = up[0]!;
    // Something had come of it, or it had been given two stops to.
    const [m] = movesOf(log, host.teams, 'home');
    if (!told(m!, log, host.teams, slip.tick)) expect(log.filter((e) => (e.kind === 'passage' || e.kind === 'behind' || (e.kind === 'out' && !e.full)) && e.tick >= 800 && e.tick <= slip.tick)).toHaveLength(3);
    expect(slip.title).toBe('Walsh forward, Hogan back');
    expect(slip.yours).toContain('Walsh');
    expect(slip.theirs).toMatch(/Stamatis.* on Hogan/);
    expect(summaryModel(host.runner.cur, log, host.teams, 'home').moves).toHaveLength(1);
  });

  it('adds up at full time, whoever won first', () => {
    for (const seed of SEEDS) {
      const s = last(seed);
      const m = summaryModel(s, eventsTo(seed), teams, 'home');
      expect(m.best).toHaveLength(3);
      if (m.winner) expect(m.sides[0]).toBe(m.winner);
      const goals = eventsTo(seed).filter((e) => e.kind === 'goal' && e.side === 'home').length;
      expect(goals).toBe(s.score.home.goals);
      // The side's column is its twelve men's days added up: a shot is a kick in both.
      const men = daysOf(eventsTo(seed), teams).slice(0, 12);
      const side = teamDays(eventsTo(seed)).home;
      expect(side.disposals).toBe(men.reduce((n, d) => n + d.kicks + d.handballs, 0));
      expect(side.marks).toBe(men.reduce((n, d) => n + d.marks, 0));
      expect(side.tackles).toBe(men.reduce((n, d) => n + d.tackles, 0));
      // A man who marks it in range has marked it inside 50, whoever kicked it.
      for (const k of ['home', 'away'] as const) expect(teamDays(eventsTo(seed))[k].marksInside).toBe(eventsTo(seed).filter((e) => e.kind === 'mark' && e.side === k && dist(e.at, goalOf(k)) <= ARC).length);
    }
  });
});

it('puts all twenty-four on the map, inside it', () => {
  const size = { w: 128, h: 68 };
  const dots = dotsAt(ticksOf(1)[400]!, 'home', mapScale(size));
  expect(dots).toHaveLength(24);
  for (const d of dots) expect(d.at.x >= 0 && d.at.x <= size.w && d.at.y >= 0 && d.at.y <= size.h).toBe(true);
  // Yours are drawn last, so they are never under one of theirs.
  expect(dots.slice(12).every((d) => d.side === 'home')).toBe(true);
});
