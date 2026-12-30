import { describe, expect, it } from 'vitest';
import { AussieLab } from '../../../src/match/aussie/lab/controller';
import { CLUB_IDS } from '../../../src/match/aussie/lab/clubs';
import { SPOTS } from '../../../src/match/aussie/sheets';
import { points, type AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { chasing, crossedPairs, ruckLoss, settleSwap, swapKey, worth, WORTH, type Bench, type Trouble } from '../../../src/match/aussie/view/hud/coach';
import { askPace, betterText, offerFor, settled, wordFor, type Asked } from '../../../src/match/aussie/view/hud/offer';
import { teams } from './match';
import { matchLength, toGo } from '../../../src/match/aussie/clock';

const SEEDS = [1, 2, 3, 5, 44];
const lab = (seed: number): AussieLab => new AussieLab({ seed, home: 'local', away: 'mallee', tick: 0, swaps: [] }, () => {});

describe('the bench', () => {
  /** A match with the bench listened to, or not: what it put to him, and what he won by. */
  const coached = (seed: number, take: boolean): { put: { swap: Bench; s: AussieSnapshot; trouble: Trouble | null }[]; margin: number; left: Bench | null; wrong: [number, number][] } => {
    const host = lab(seed);
    const { runner } = host;
    const put: { swap: Bench; s: AussieSnapshot; trouble: Trouble | null }[] = [];
    const asked: Asked[] = [];
    let looked = -1;
    while (!runner.finished) {
      runner.step();
      const s = runner.cur;
      if (s.phaseAt === looked || !settled(s, s.tick)) continue;
      looked = s.phaseAt;
      const o = offerFor(host, s, runner.history, s.tick, asked);
      if (!o) continue;
      // Nothing said while the goal is still going up.
      expect(offerFor(host, s, runner.history, s.phaseAt, asked)).toBeNull();
      asked.push({ at: s.phaseAt, key: swapKey(o.swap.ours, o.swap.place) });
      put.push({ swap: o.swap, s, trouble: o.trouble });
      if (take) host.swap(o.swap.ours, o.swap.place);
    }
    return { put, margin: points(runner.cur.score.home) - points(runner.cur.score.away), left: settleSwap(host, 'goals'), wrong: crossedPairs(teams.home, host.board('home')) };
  };

  it('speaks at dead balls, a few times a match at most, and only for a swap that comes out ahead on its own card', () => {
    let asked = 0;
    for (const seed of SEEDS) {
      const { put } = coached(seed, false);
      for (const { swap, s, trouble } of put) {
        const chase = swap.how === 'chase';
        // Chasing goals late it may cost something, and the card says so. Any other time it is worth it or it is not said.
        if (chase) {
          expect(chasing(s, 'home')).toBe(true);
          expect(swap.net.yours).toBeGreaterThanOrEqual(2);
          expect(worth(swap.net)).toBeGreaterThanOrEqual(-3);
        } else expect(worth(swap.net)).toBeGreaterThanOrEqual(swap.how === 'set' ? WORTH : WORTH + 1);
        expect(ruckLoss(swap.preview)).toBe(0);
        expect(toGo(s.clock!)).toBeGreaterThanOrEqual(25);
        // It says somebody is being beaten only when it moves him, and the one doing it is worse off for it.
        expect(trouble !== null).toBe(swap.how === 'on');
        if (!trouble) continue;
        expect(trouble.marks >= 3 || trouble.goals >= 2).toBe(true);
        expect(s.men[trouble.rival]!.opponent).toBe(trouble.ours);
        expect(swap.ours).toBe(s.men[trouble.ours]!.place);
        const e = swap.preview.ends.find((x) => x.forward === teams.away.men[s.men[trouble.rival]!.place]!.name)!;
        expect(e.after).toBeLessThan(e.before);
      }
      expect(put.length, `seed ${seed}`).toBeLessThanOrEqual(3);
      expect(new Set(put.map((x) => swapKey(x.swap.ours, x.swap.place))).size).toBe(put.length);
      asked += put.length;
    }
    expect(asked).toBeGreaterThan(0);
  }, 20_000);

  it('sees men on the wrong magnets in the first two minutes, and has no more to say about it once they are put right', () => {
    for (const seed of SEEDS) {
      const { put, left, wrong } = coached(seed, true);
      expect(put[0]!.swap.how).toBe('set');
      expect(put[0]!.s.clock!.quarter, `seed ${seed}`).toBe(1);
      expect(left?.how, `seed ${seed}`).not.toBe('set');
      // Sending his best defender forward late to chase a game leaves something to put right behind him. Nothing else does.
      if (!put.some((x) => x.swap.how === 'chase')) expect([left, wrong], `seed ${seed}`).toEqual([null, []]);
    }
  }, 20_000);

  it('says wrong magnets only of two men who are both off their own and right on each other\'s, and says those first', () => {
    for (const home of CLUB_IDS) {
      const host = new AussieLab({ seed: 1, home, away: home === 'mallee' ? 'local' : 'mallee', tick: 0, swaps: [] }, () => {});
      const sheet = host.teams.home;
      let set = 0;
      for (let i = 0; i < 12; i++) {
        const b = settleSwap(host, 'goals');
        if (!b) break;
        const board = host.board('home');
        const own = (place: number, spot: number): boolean => sheet.men[place]!.position === SPOTS[spot]!.position;
        const [x, y] = [board.indexOf(b.ours), board.indexOf(b.place)];
        const wrong = !own(b.ours, x) && !own(b.place, y) && own(b.ours, y) && own(b.place, x);
        expect(b.how, `${sheet.men[b.ours]!.name} and ${sheet.men[b.place]!.name}`).toBe(wrong ? 'set' : 'better');
        // Something true to say of the others, too, with the numbers off the card.
        if (b.how === 'better') {
          const { head, more } = betterText(b.preview);
          expect(head).not.toMatch(/wrong/);
          expect(b.preview.ends.length === 0 || /\d+%.* \d+%/.test(more) || /a bit in it/.test(more), more).toBe(true);
        } else {
          expect(set).toBe(i);
          set++;
        }
        host.swap(b.ours, b.place);
      }
      expect(set, home).toBeGreaterThan(0);
    }
  });

  it('keeps one of its three for the second half', () => {
    const host = lab(1);
    const { runner } = host;
    while (!(settled(runner.cur, runner.cur.tick) && offerFor(host, runner.cur, runner.history, runner.cur.tick, []))) runner.step();
    const s = runner.cur;
    const two: Asked[] = [{ at: -9000, key: 'x' }, { at: -8000, key: 'y' }];
    const at = (left: number, asked: readonly Asked[]) => offerFor(host, { ...s, clock: { ...s.clock!, quarters: 1, quarter: 1, left } }, runner.history, s.tick, asked);
    // A match of one long quarter has as much to go as there is on the clock.
    const half = matchLength(1) / 2;
    expect(at(half + 1, two.slice(1))).not.toBeNull();
    expect(at(half + 1, two)).toBeNull();
    expect(at(half - 1, two)).not.toBeNull();
    expect(at(half - 1, [...two, { at: -7000, key: 'z' }])).toBeNull();
  });

  it('says so when a man is being beaten and there is nobody better, with the call that helps', () => {
    let words = 0;
    for (const seed of SEEDS) {
      const host = lab(seed);
      while (!host.runner.finished) {
        host.runner.step();
        const s = host.runner.cur;
        const w = s.phase === 'dead' && s.tick === s.phaseAt + 30 ? wordFor(host, s, host.runner.history) : null;
        if (!w) continue;
        words++;
        expect(w.head).toMatch(/ has got hold of /);
        expect(w.more).toMatch(/^Nobody better\. Extra back/);
      }
    }
    expect(words).toBeGreaterThan(0);
  }, 20_000);

  // Sixteen matches only catch advice that throws games away. Over 140 (seeds 1 up, every offer taken) it was
  // worth 4.0 points a match, give or take 3.4: help, and not a match on its own.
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
