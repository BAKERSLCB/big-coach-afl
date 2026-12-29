import { describe, expect, it } from 'vitest';
import { AussieLab, isAussieLabHash, parseAussieHash, parseSwaps, swapsText } from '../../../src/match/aussie/lab/controller';
import { follow, goingTo, shotFor, type View } from '../../../src/match/aussie/view/camera';
import { footyArt } from '../../../src/match/aussie/view/art';
import { pictureOf } from '../../../src/match/aussie/view/picture';
import { place, unplace } from '../../../src/match/aussie/view/project';
import { lineFor, nameOf, reportOf } from '../../../src/match/aussie/view/words';
import { AussieSim } from '../../../src/match/aussie/sim';
import { TEAMS } from '../../../src/match/aussie/sheets';
import type { AussieEvent } from '../../../src/match/aussie/state';

const teams = { home: TEAMS.local!, away: TEAMS.mallee! };
const PHONES: View[] = [{ width: 844, height: 390, top: 40, bottom: 58 }, { width: 667, height: 375, top: 40, bottom: 58 }];

describe('the camera', () => {
  it('keeps the ball and where it is going on both phones, clear of the bars, for whole matches', () => {
    let ticks = 0;
    let lost = 0;
    let least = 9;
    for (const seed of [1, 2, 3]) {
      const sim = new AussieSim(teams.home, teams.away, seed);
      while (!sim.finished) {
        sim.step();
        if (sim.tick % 4) continue;
        const s = sim.snapshot();
        for (const v of PHONES) {
          const shot = shotFor(s, v, 0.5);
          least = Math.min(least, shot.zoom);
          for (const at of [s.ball, goingTo(s) ?? s.ball]) {
            const p = place(at);
            const x = (p.x - shot.x) * shot.zoom + v.width / 2;
            const y = (p.y - shot.y) * shot.zoom + v.height / 2;
            ticks++;
            if (x < 12 || x > v.width - 12 || y < v.top || y > v.height - v.bottom) lost++;
          }
        }
      }
    }
    expect(ticks).toBeGreaterThan(10000);
    expect(lost / ticks).toBeLessThan(0.002);
    // A player is never drawn at less than his own pixels.
    expect(least).toBeGreaterThanOrEqual(1);
  });

  it('settles on what it was asked for and cuts when told', () => {
    const want = { x: 500, y: 300, zoom: 1.5 };
    let now = { x: 100, y: 100, zoom: 2 };
    for (let i = 0; i < 240; i++) now = follow(now, want, 16.7);
    expect(now.zoom).toBe(1.5);
    expect(Math.abs(now.x - 500)).toBeLessThan(0.5);
    expect(follow({ x: 0, y: 0, zoom: 1 }, want, 16, true)).toEqual(want);
  });

  it('draws a point where it can be found again', () => {
    const back = unplace(place({ x: 73, y: 11 }));
    expect(back.x).toBeCloseTo(73, 9);
    expect(back.y).toBeCloseTo(11, 9);
  });
});

describe('the picture and the words', () => {
  it('has a pose for every man and a line for every event, with no gaps in the names', () => {
    const sim = new AussieSim(teams.home, teams.away, 2);
    while (!sim.finished) {
      sim.step();
      if (sim.finished) break;
      const s = sim.snapshot();
      if (s.tick % 5 === 0) for (const m of s.men) {
        const p = pictureOf(s, m, s.tick / 7);
        if (!(p.frame >= 0 && p.frame <= 5 && p.jump >= 0 && p.jump < 3)) throw new Error(JSON.stringify(p));
      }
      for (const e of s.events) {
        const line = lineFor(e, teams);
        if (line !== null) expect(line).not.toMatch(/undefined|null|NaN|^ |  /);
      }
    }
  });

  it('counts marks at the end they were taken', () => {
    const at = { x: 0, y: 0 };
    const e = (over: Partial<AussieEvent>): AussieEvent => ({ kind: 'kick', tick: 1, side: 'home', man: 1, other: 11, at, ...over });
    const r = reportOf([e({ inside50: true }), e({ kind: 'mark', man: 11, contested: true }), e({ inside50: true }), e({ kind: 'mark', side: 'away', man: 12 }), e({ kind: 'goal', man: 11 })], teams, [11]);
    expect(r.inside).toEqual({ home: 1, away: 0 });
    expect(r.contested).toEqual({ home: 1, away: 0 });
    expect(r.men).toEqual([{ id: 11, name: 'Hogan', marks: 1, goals: 1 }]);
    expect(nameOf(teams, 23)).toBe('Stamatis');
  });

  it('paints the footy red', () => {
    const b = footyArt();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) expect([0x309960, 0x80ce6b, 0x187357, 0xffffff]).not.toContain(b.get(x, y).alpha ? b.get(x, y).color : 0);
  });
});

describe('the lab', () => {
  const base = { seed: 4, home: 'local', away: 'mallee', tick: 0, swaps: [] };
  it('brings the same moment back from its link, swaps and all', () => {
    const lab = new AussieLab(base);
    for (let i = 0; i < 300; i++) lab.step();
    expect(lab.swap(0, 11)).toBeNull();
    expect(lab.pending()).toEqual([0, 11]);
    for (let i = 0; i < 1200; i++) lab.step();
    expect(lab.board('home')[11]).toBe(0);
    const again = new AussieLab(parseAussieHash(lab.hash()));
    expect(JSON.stringify(again.snap)).toBe(JSON.stringify(lab.snap));
  });

  it('changes the starting board before the first bounce, and can take a swap back', () => {
    const lab = new AussieLab(base);
    lab.swap(0, 11);
    expect(lab.board('home')[11]).toBe(0);
    for (let i = 0; i < 100; i++) lab.step();
    lab.swap(4, 5);
    lab.cancel();
    expect(lab.pending()).toBeNull();
    lab.step();
    expect(lab.pending()).toBeNull();
    expect(lab.log).toHaveLength(2);
  });

  it('builds a starting board from several swaps', () => {
    const lab = new AussieLab(base);
    lab.swap(0, 11);
    lab.swap(1, 10);
    lab.swap(0, 11);
    expect(lab.board('home')).toEqual([0, 10, 2, 3, 4, 5, 6, 7, 8, 9, 1, 11]);
    expect(new AussieLab(parseAussieHash(lab.hash())).board('home')).toEqual(lab.board('home'));
  });

  it('forgets swaps from a future that has been rewound past', () => {
    const lab = new AussieLab(base);
    for (let i = 0; i < 400; i++) lab.step();
    lab.swap(0, 11);
    lab.seek(100);
    expect(lab.pending()).toBeNull();
    lab.swap(1, 10);
    expect(lab.log).toEqual([{ tick: 100, side: 'home', a: 1, b: 10 }]);
  });

  it('reads and writes the swap list, and drops what it cannot read', () => {
    expect(swapsText(parseSwaps('120.0.11,300.x'))).toBe('120.0.11,300.x');
    expect(parseSwaps('120.0.0,oops,-4.1.2,5.1.99,,7.1.2')).toEqual([{ tick: 7, side: 'home', a: 1, b: 2 }]);
    expect(parseAussieHash('#aussielab?home=nobody&seed=9')).toMatchObject({ home: 'local', away: 'mallee', seed: 9 });
    expect([isAussieLabHash('#aussielab'), isAussieLabHash('#aussielab?seed=1'), isAussieLabHash('#aussielabs'), isAussieLabHash('#lab')]).toEqual([true, true, false, false]);
  });
});
