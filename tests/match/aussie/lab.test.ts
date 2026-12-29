import { describe, expect, it } from 'vitest';
import { parseSwaps, swapsText } from '../../../src/match/aussie/inputs';
import { AussieLab, isAussieLabHash, parseAussieHash } from '../../../src/match/aussie/lab/controller';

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
