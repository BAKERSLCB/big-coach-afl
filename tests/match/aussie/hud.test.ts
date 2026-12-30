import { beforeAll, describe, expect, it } from 'vitest';
import { dist } from '../../../src/match/core/vec';
import { ARC, goalOf } from '../../../src/match/aussie/ground';
import { AussieLab } from '../../../src/match/aussie/lab/controller';
import { clubMatch, CLUB_IDS } from '../../../src/match/aussie/lab/clubs';
import type { CallPreview, EndPreview } from '../../../src/match/aussie/board';
import { SPOTS } from '../../../src/match/aussie/sheets';
import { AussieSim } from '../../../src/match/aussie/sim';
import { endsAt, type AussieEvent, type AussieSnapshot } from '../../../src/match/aussie/snapshot';
import { bannerAt } from '../../../src/match/aussie/view/hud/banners';
import { callButtons, priceOf } from '../../../src/match/aussie/view/hud/callButtons';
import { askedOf, askedReceipt } from '../../../src/match/aussie/view/hud/callTally';
import { candidates, matchUps, netOf, verdict } from '../../../src/match/aussie/view/hud/coach';
import { isOver } from '../../../src/match/aussie/view/hud/host';
import { dotsAt, mapScale } from '../../../src/match/aussie/view/hud/minimap';
import { manModel } from '../../../src/match/aussie/view/hud/manCard';
import { popupAt, popupsIn, runsTo, tagSpot, wayToStar, wordSpot } from '../../../src/match/aussie/view/hud/popups';
import { callReceiptAt, receiptAt, SLIP, slipAt } from '../../../src/match/aussie/view/hud/receipts';
import { boardModel } from '../../../src/match/aussie/view/hud/scoreboard';
import { angleWords, shotModel } from '../../../src/match/aussie/view/hud/shotCard';
import { summaryModel } from '../../../src/match/aussie/view/hud/summary';
import { tagsFor } from '../../../src/match/aussie/view/hud/tags';
import { daysOf, firstBoard, foeAt, movedOn, movesOf, receiptFor, teamDays, told } from '../../../src/match/aussie/view/hud/tally';
import { tickerModel } from '../../../src/match/aussie/view/hud/ticker';
import { Camera } from '../../../src/match/aussie/view/camera';
import { aussieLayout, FIGURE_HALF, FIGURE_PX, NO_INSETS, toScreen, type Rect } from '../../../src/match/aussie/view/layout';
import { toWorld } from '../../../src/match/aussie/view/project';
import { LOOK } from '../../../src/match/aussie/view/shotSeat';
import { Stage } from '../../../src/match/aussie/view/stage';
import { writeUp } from '../../../src/match/aussie/words/reportFacts';
import { parseSwaps } from '../../../src/match/aussie/inputs';
import { densityFor } from '../../../src/world/viewport';
import { eventsTo, teams, ticksOf } from './match';

const SEEDS = [1, 2, 3, 5, 44];
const lab = (seed: number): AussieLab => new AussieLab({ seed, home: 'local', away: 'mallee', tick: 0, swaps: [] }, () => {});
const last = (seed: number): AussieSnapshot => ticksOf(seed)[ticksOf(seed).length - 1]!;

// Played here, so the first test to want them is not the one that runs out of time.
beforeAll(() => SEEDS.forEach((seed) => ticksOf(seed)), 30_000);

describe('what goes up over the play', () => {
  // Forty until A3. A free kick is always named, and there are four or five a match besides the ones out on the full.
  it('is at most fifty words in four quarters, with none for a plain mark, tackle or kick', () => {
    for (const seed of SEEDS) {
      const events = eventsTo(seed);
      const up = popupsIn(events, Infinity, teams, 'home');
      expect(up.length, `seed ${seed}`).toBeLessThanOrEqual(50);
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
      // His card says who he is, and a chip would be on somebody's head.
      if (s.shot) expect([t.has, t.to]).toEqual([null, null]);
    }
    expect(to).toBeGreaterThan(50);
  });

  it('hangs a tag over a man or beside him and never on him, and takes it down as the picture leaves for the goals', () => {
    const size = { w: 96, h: 26 };
    for (const [w, h] of [[844, 340], [852, 345], [667, 375], [390, 780]] as const) {
      const l = aussieLayout({ w, h }, NO_INSETS, densityFor(3));
      const k = l.artPx;
      for (let x = l.clear.x + 20; x < l.clear.x + l.clear.w - 20; x += 40) for (let y = l.ticker.y; y < l.vp.h - 60; y += 9) {
        const at = tagSpot(l, { x, y }, size, k);
        const tag = { x0: at.x - size.w / 2, x1: at.x + size.w / 2, y0: at.y - size.h, y1: at.y };
        const on = Math.min(tag.x1, x + FIGURE_HALF * k) - Math.max(tag.x0, x - FIGURE_HALF * k) > 0 && Math.min(tag.y1, y + FIGURE_PX * k) - Math.max(tag.y0, y) > 0;
        expect(on, `${w}x${h}, head at ${x},${y}`).toBe(false);
        expect(tag.y0).toBeGreaterThanOrEqual(l.ticker.y + l.ticker.h);
        expect(tag.x0 >= l.clear.x && tag.x1 <= l.clear.x + l.clear.w, `${w}x${h}, head at ${x},${y}`).toBe(true);
      }
    }
    let tags = 0;
    for (const seed of SEEDS) {
      const all = eventsTo(seed);
      for (const e of all) if (e.kind === 'set-shot') {
        const p = popupAt(all, e.tick + LOOK.from - 1, teams);
        if (p?.size === 'tag' && p.man === e.man) tags++;
        expect(popupAt(all, e.tick + LOOK.from + 0.1, teams)?.size).not.toBe('tag');
      }
    }
    expect(tags).toBeGreaterThan(0);
  });

  it('keeps a line of the call back until the picture is there', () => {
    const calls = [{ tick: 100, text: 'Early', weight: 1 as const, who: 'call' as const }, { tick: 110, text: 'Big', weight: 4 as const, who: 'call' as const }];
    expect(tickerModel(calls, 1, 99)).toBeNull();
    expect(tickerModel(calls, 1, 105)?.text).toBe('Early');
    expect(tickerModel(calls, 1, 112)).toMatchObject({ text: 'Big', big: true });
  });
});

describe('a goal', () => {
  const share = (a: Rect, b: Rect): number => (Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))) / (a.w * a.h);
  const SCREENS = ([[844, 340, 3], [852, 345, 3], [844, 300, 3], [750, 319, 3], [667, 375, 2], [390, 780, 3]] as const).map(([w, h, dpr]) => {
    // As big as hud.css can make it.
    const font = h > w ? Math.min(66, 0.12 * w) : Math.min(66, Math.max(40, 0.15 * h));
    return { name: `${w}x${h}`, l: aussieLayout({ w, h }, NO_INSETS, densityFor(dpr)), size: { w: Math.max(font * 3.3, 260), h: font + 36 } };
  });
  it.each([1, 3, 44])('never has its word over the man who kicked it, on any screen: seed %i', (seed) => {
    const all = ticksOf(seed);
    const stage = new Stage(all[0]!);
    const watched = SCREENS.map((x) => ({ ...x, cam: new Camera(x.l, all[0]!, stage.lastBall), up: null as { tick: number; man: number; at: Rect } | null }));
    let goals = 0;
    for (const s of all.slice(1)) {
      stage.see(s);
      const p = popupAt(s.events, s.tick + 1, teams);
      if (p?.star) goals++;
      for (const x of watched) {
        const { l, cam } = x;
        cam.see(s, stage.lastBall, stage.cutAt);
        if (!p?.star && (!x.up || s.tick > x.up.tick + 40)) continue;
        const on = (at: { x: number; y: number }) => toScreen(l, cam.view(1), toWorld(at.x, at.y));
        const body = (id: number): Rect => {
          const f = on(s.men[id]!.at);
          return { x: f.x - FIGURE_HALF * l.artPx, y: f.y - FIGURE_PX * l.artPx, w: 2 * FIGURE_HALF * l.artPx, h: FIGURE_PX * l.artPx };
        };
        if (p?.star) x.up = { tick: s.tick, man: p.man!, at: wordSpot(l, x.size, wayToStar(l, on(s.men[p.man!]!.at), on(runsTo(s.men[p.man!]!)), on(p.at)), s.men.filter((m) => m.id !== p.man).map((m) => body(m.id))) };
        expect(share(body(x.up!.man), x.up!.at), `${x.name} tick ${s.tick}`).toBeLessThanOrEqual(0.15);
      }
    }
    expect(goals).toBeGreaterThan(2);
  }, 15_000);
});

describe('the three calls', () => {
  it('shows which is on, what is left of it and who went back, from the moment it is pressed', () => {
    expect(callButtons(null, null, teams).map((b) => b.on)).toEqual([false, false, false]);
    // Pressed on a paused screen: the picture has not got to it.
    expect(callButtons(null, 'long', teams)[0]).toEqual({ kind: 'long', on: true, left: 3, man: '' });
    expect(callButtons({ kind: 'long', since: 5, left: 1, man: null }, 'long', teams)[0]!.left).toBe(1);
    expect(callButtons({ kind: 'extra', since: 5, left: null, man: 8 }, 'extra', teams)[2]).toMatchObject({ on: true, man: teams.home.men[8]!.name });
    // Dropped, and the picture still has it on.
    expect(callButtons({ kind: 'slow', since: 5, left: null, man: null }, null, teams).some((b) => b.on)).toBe(false);
  });

  it('keeps counting for the man still where he was sent after the other one is moved on', () => {
    const swap = (tick: number, man: number, other: number, a: number, b: number): AussieEvent => ({ kind: 'swap', tick, side: 'home', man, other, at: { x: 0, y: 0 }, spots: [a, b] });
    const goal = (tick: number, man: number): AussieEvent => ({ kind: 'goal', tick, side: 'home', man, other: null, at: { x: 100, y: 38 } });
    // 10 goes to full forward for 1, who is sent to the back pocket and later on to the wing.
    const log = [swap(100, 10, 1, 11, 2), goal(900, 10), swap(2000, 1, 7, 7, 2), goal(3000, 10), goal(3100, 1)];
    const all = movesOf(log, teams, 'home');
    const said = receiptFor(all[0]!, log, teams, 4000, (id) => movedOn(all[0]!, id, all));
    expect(said.yours).toContain('two goals');
    expect(movedOn(all[0]!, 10, all)).toBe(Infinity);
    expect(movedOn(all[0]!, 1, all)).toBe(2000);
    const book = writeUp(log, teams, last(1));
    expect(book.swaps.find((x) => x.tick === 100)!.ends.map((m) => [m.man, m.own.goals])).toEqual([[10, 2], [1, 0]]);
  });

  it('says what each buys and what it costs, short enough for its slip', () => {
    const host = lab(1);
    for (const kind of ['long', 'slow', 'extra'] as const) {
      const p = priceOf(host.previewCall(kind), (place) => teams.home.men[place]!.name);
      for (const line of [p.buys, p.costs]) {
        expect(line.length).toBeGreaterThan(10);
        expect(line.length, line).toBeLessThanOrEqual(42);
      }
    }
  });

  it('has Go long and Extra back before and after, and a chance that drops is on the cost line', () => {
    const end = (before: number, after: number, forwardIsOurs: boolean): EndPreview => ({ forward: 'Doolan', defender: 'Stamatis', forwardIsOurs, before, after });
    const p = (kind: 'long' | 'extra', e: EndPreview): CallPreview => ({ ...lab(1).previewCall(kind), kind, end: e });
    const name = (place: number): string => teams.home.men[place]!.name;
    const long = priceOf(p('long', end(29, 22, true)), name);
    expect(long.buys).not.toMatch(/%/);
    expect(long.costs).toMatch(/29%.* 22%/);
    expect(priceOf(p('long', end(22, 29, true)), name).buys).toMatch(/22%.* 29%/);
    // No change is not a price: the one number, once.
    for (const after of [36, 37, 38]) expect(priceOf(p('long', end(37, after, true)), name).costs.match(/\d+%/g)).toEqual([`${after}%`]);
    expect(priceOf(p('extra', end(40, 25, false)), name).buys).toMatch(/40%.* 25%/);
    // Never sold as a good thing when it is not one.
    expect(priceOf(p('extra', end(25, 27, false)), name).buys).not.toMatch(/%/);
    // And what is on the slip is what the sim says.
    for (const kind of ['long', 'extra'] as const) {
      const real = lab(1).previewCall(kind);
      const slip = priceOf(real, name);
      // A point either way is no change, and it says the one number.
      const said = real.end && (Math.abs(real.end.before - real.end.after) <= 1 ? [real.end.after] : [real.end.before, real.end.after]);
      if (real.end) for (const n of said!) if (kind === 'long' || real.end.after < real.end.before) expect(`${slip.buys} ${slip.costs}`).toContain(`${n}%`);
    }
  });

  it('is not judged on a kick that had already left the boot, nor at all if it was on for under five seconds', () => {
    const at = goalOf('home', 1);
    const ev = (kind: AussieEvent['kind'], tick: number, more: Partial<AussieEvent> = {}): AussieEvent => ({ kind, tick, side: 'home', man: 1, other: null, at, ...more });
    const asked = (tick: number, off: number): AussieEvent[] => [ev('call', tick, { call: 'long', man: null }), ev('call-off', off, { call: 'long', why: 'dropped', man: null })];
    const log = (call: number, off: number): AussieEvent[] => [ev('kick', 100, { inside50: true }), ev('mark', 140), ev('shot', 300), ev('goal', 340), ev('kick', 700, { inside50: true }), ev('mark', 740), ev('end', 900), ...asked(call, off)].sort((a, b) => a.tick - b.tick);
    const said = (l: AussieEvent[]): string => askedReceipt(askedOf(l, 'home')[0]!, l, teams, 900).yours;
    expect(said(log(50, 500))).toBe('One inside 50: one mark, one goal');
    // On the run-up it is still his to kick; off the boot it is not.
    expect(said(log(290, 500))).toContain('one goal');
    expect(said(log(310, 500))).not.toMatch(/goal|mark/);
    expect(said(log(310, 720))).toBe('One inside 50: one mark');
    const moves = (l: AussieEvent[]): string[] => summaryModel({ ...last(1), tick: 900 }, l, teams, 'home').moves.map((m) => m.title);
    expect(moves(log(50, 149))).toEqual([]);
    expect(moves(log(50, 150))).toEqual(['Go long']);
    expect(moves([...log(50, 160), ...asked(400, 600), ...asked(605, 615)].sort((a, b) => a.tick - b.tick))).toEqual(['Go long, twice']);
  });

  it('owns up to what it did at both ends, on a slip in the match and on the card at the end', () => {
    const host = new AussieLab({ seed: 45, home: 'local', away: 'mallee', tick: 0, swaps: parseSwaps('200.long,2500.extra,4500.slow,6500.drop') }, () => {});
    while (!host.runner.finished) host.runner.step();
    const { history: log, cur } = host.runner;
    const asked = askedOf(log, 'home');
    expect(asked.map((a) => a.kind)).toEqual(['long', 'extra', 'slow']);
    for (const a of asked) {
      expect(a.to).toBeGreaterThan(a.from);
      const got = askedReceipt(a, log, host.teams, cur.tick);
      const left = (e: AussieEvent): number => log.filter((x) => (x.kind === 'kick' || x.kind === 'shot') && x.tick <= e.tick).pop()!.tick;
      const goals = (side: 'home' | 'away'): number => log.filter((e) => e.kind === 'goal' && e.side === side && left(e) > a.from && left(e) <= a.to!).length;
      if (goals('away')) expect(got.theirs).toContain(`They kicked ${goals('away')}.`);
      expect(got.yours).not.toBe('');
      expect(got.theirs).not.toBe('');
    }
    const slips = new Set<string>();
    for (let t = 0; t < cur.tick; t += 5) {
      const up = callReceiptAt(log, t, host.teams, 'home');
      if (up) slips.add(up.title);
    }
    expect(slips.size).toBeGreaterThanOrEqual(2);
    expect(summaryModel(cur, log, host.teams, 'home').moves).toHaveLength(3);
    // A call is not a man on the board.
    expect(firstBoard(host.inputs().map((i) => ({ ...i, tick: 0 })), host.teams)).toHaveLength(0);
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
    // Whoever the picture has standing him, and nobody else.
    const s = host.runner.cur;
    const hogan = s.men.find((x) => x.name === 'Hogan' && x.side === 'home')!;
    expect(slip.theirs).toMatch(new RegExp(`^${s.men[hogan.opponent]!.name}: .* on Hogan$`));
    expect(summaryModel(host.runner.cur, log, host.teams, 'home').moves).toHaveLength(1);
  });

  // Both sides start with men off their team sheet's spots, and both move some more as it goes.
  it('names the man who is really on him, on every slip, card and paper, whoever is playing whom', () => {
    const swaps = [[0, 0, 11], [300, 4, 6], [700, 1, 9], [1300, 0, 3]] as const;
    let [slips, moved] = [0, 0];
    for (const home of CLUB_IDS) for (const away of CLUB_IDS) {
      const club = clubMatch(home, away);
      const sim = new AussieSim(club.home, club.away, 7, swaps.flatMap(([tick, a, b]) => [{ tick, side: 'home' as const, a, b }, { tick: tick && tick + 200, side: 'away' as const, a: b, b: a === 0 ? 7 : a }]));
      const log: AussieEvent[] = [];
      const lab = { side: 'home' as const, teams: club };
      while (sim.tick < 3000) {
        sim.step();
        const s = sim.snapshot();
        log.push(...s.events);
        const news = s.events.some((e) => e.kind === 'swap');
        if (news) moved++;
        if (!news && s.tick % 500 !== 0) continue;
        const book = writeUp(log, club, s);
        const at = `${home} v ${away} at ${s.tick}`;
        for (const m of s.men) {
          expect(foeAt(log, club, m.side, m.spot, s.tick), at).toBe(m.id);
          expect(foeAt(log, club, m.side === 'home' ? 'away' : 'home', SPOTS[m.spot]!.opponent, s.tick), at).toBe(m.opponent);
          expect(manModel(s, m.id, log, club, lab.side)!.opponent.id, at).toBe(m.opponent);
          expect(book.opponentOf(m.id), at).toBe(m.opponent);
        }
        for (const side of ['home', 'away'] as const) for (const move of movesOf(log, club, side)) for (const x of move.men) {
          if (x.end !== 'back' || s.men[x.id]!.spot !== x.spot || move.men.every((y) => y.end === 'back')) continue;
          expect(receiptFor(move, log, club, s.tick).theirs, at).toContain(`${s.men[s.men[x.id]!.opponent]!.name}: `);
          slips++;
        }
      }
    }
    expect(moved).toBeGreaterThan(48);
    expect(slips).toBeGreaterThan(40);
  }, 40_000);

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
      for (const k of ['home', 'away'] as const) expect(teamDays(eventsTo(seed))[k].marksInside).toBe(eventsTo(seed).filter((e) => e.kind === 'mark' && e.side === k && dist(e.at, goalOf(k, endsAt(e))) <= ARC).length);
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

describe('the slip off the bench', () => {
  it.each([[844, 390], [844, 340], [852, 300], [667, 375], [390, 780]])('lies on none of the buttons at %ix%i', (w, h) => {
    const l = aussieLayout({ w, h }, NO_INSETS, densityFor(3));
    const { right, foot } = slipAt(l);
    const r = { x: right - SLIP.w, y: foot - SLIP.h, w: SLIP.w, h: SLIP.h };
    expect(r.x).toBeGreaterThanOrEqual(0);
    for (const c of [l.map, l.boardButton, l.calls, l.dock]) expect(r.x < c.x + c.w && r.x + r.w > c.x && r.y < c.y + c.h && r.y + r.h > c.y).toBe(false);
  });
});
