import { beforeAll, describe, expect, it } from 'vitest';
import { AussieLab } from '../../../src/match/aussie/lab/controller';
import type { AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { bannerAt } from '../../../src/match/aussie/view/hud/banners';
import { benchSwap, candidates, gain, matchUps, netOf, troubleAt, verdict } from '../../../src/match/aussie/view/hud/coach';
import { dotsAt, mapScale } from '../../../src/match/aussie/view/hud/minimap';
import { askPace, offerFor } from '../../../src/match/aussie/view/hud/offer';
import { popupAt, popupsIn } from '../../../src/match/aussie/view/hud/popups';
import { receiptAt } from '../../../src/match/aussie/view/hud/receipts';
import { boardModel } from '../../../src/match/aussie/view/hud/scoreboard';
import { angleWords, shotModel } from '../../../src/match/aussie/view/hud/shotCard';
import { summaryModel } from '../../../src/match/aussie/view/hud/summary';
import { tagsFor } from '../../../src/match/aussie/view/hud/tags';
import { daysOf, firstBoard, movesOf, teamDays } from '../../../src/match/aussie/view/hud/tally';
import { tickerModel } from '../../../src/match/aussie/view/hud/ticker';
import { eventsTo, teams, ticksOf } from './match';

const SEEDS = [1, 2, 3, 5, 44];
const lab = (seed: number): AussieLab => new AussieLab({ seed, home: 'local', away: 'mallee', tick: 0, swaps: [] }, () => {});
const last = (seed: number): AussieSnapshot => ticksOf(seed)[ticksOf(seed).length - 1]!;

// Played here, so the first test to want them is not the one that runs out of time.
beforeAll(() => SEEDS.forEach((seed) => ticksOf(seed)), 30_000);

describe('what goes up over the play', () => {
  it('is at most twenty-five words in ten passages, with none for a plain mark, tackle or kick', () => {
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
  it('counts bounces until there is a clock, and tells the time once there is', () => {
    const s = ticksOf(1)[0]!;
    expect(boardModel(s, teams, 'home')).toMatchObject({ period: 'Bounce', time: `1 of ${s.passage!.of}`, chip: { text: 'Centre bounce' } });
    expect(boardModel({ ...s, passage: null, clock: { quarter: 3, quarters: 4, left: 83 } } as AussieSnapshot, teams, 'home')).toMatchObject({ period: 'Q3', time: '1:23' });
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
      const n = netOf(c.preview.ends);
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
  it('speaks at dead balls, a few times a match at most, and only when it has something better', () => {
    let asked = 0;
    for (const seed of SEEDS) {
      const host = lab(seed);
      const { runner } = host;
      let n = 0;
      let was = -1;
      while (!runner.finished) {
        runner.step();
        const s = runner.cur;
        if (s.phase !== 'dead' || s.phaseAt === was || !troubleAt(s, runner.history, 'home')) continue;
        was = s.phaseAt;
        const t = troubleAt(s, runner.history, 'home')!;
        expect(t.marks >= 3 || t.goals >= 2).toBe(true);
        expect(s.men[t.rival]!.opponent).toBe(t.ours);
        const b = benchSwap(host, s, t);
        if (!b) continue;
        n++;
        if (b.how === 'on') expect(b.net.theirs).toBeLessThanOrEqual(-2);
        else expect(gain(b.net)).toBeGreaterThan(2);
        // Nothing said while the goal is still going up.
        expect(offerFor(host, s, runner.history, s.phaseAt)).toBeNull();
      }
      expect(n, `seed ${seed}`).toBeLessThanOrEqual(4);
      asked += n;
    }
    expect(asked).toBeGreaterThan(0);
  }, 20_000);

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
    // Made before the first bounce, so the match's own log never saw it.
    const log = [...firstBoard(host.inputs(), host.teams), ...host.runner.history];
    expect(movesOf(log, host.teams, 'home')).toHaveLength(1);
    const early = Array.from({ length: 800 }, (_, t) => receiptAt(log, t, host.teams, 'home')).filter(Boolean);
    expect(early).toHaveLength(0);
    const bounce = log.find((e) => e.kind === 'passage' && e.tick >= 800)!;
    const slip = receiptAt(log, bounce.tick + 20, host.teams, 'home')!;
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
