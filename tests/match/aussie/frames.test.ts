// The store the footballers' pictures are kept in: what it will paint in one frame of the match, who goes
// first, what a man wears while he waits, and how much it keeps.
import { describe, expect, it } from 'vitest';
import { PixelBuffer } from '../../../src/art/pixel';
import { TEAMS } from '../../../src/match/aussie/sheets';
import {
  bare, FootballerFrames, footballerTeam, FRAME_H, FRAME_W, FRAMES, LIMITS, paintFootballer, PAINT, pictureKey, umpireLook, VIEWS,
  type FootAnim, type Footballer, type FootPicture,
} from '../../../src/match/aussie/view/art/footballer';

const local = footballerTeam(TEAMS.local!, 'home'), away = footballerTeam(TEAMS.mallee!, 'away');
const men = [...local, ...away];
const pic = (anim: FootAnim, frame = 0, more: Partial<FootPicture> = {}): FootPicture => ({ anim, frame, view: 'front', left: false, ball: false, tired: 0, ...more });
const page = (): PixelBuffer => new PixelBuffer(FRAME_W, FRAME_H);
/** The same picture, to the pixel. */
const same = (a: PixelBuffer, b: PixelBuffer): boolean => a.data.every((v, i) => v === b.data[i]);
/** One man's turn, as the scene takes it. */
const turn = (store: FootballerFrames, on: ReturnType<typeof bare>, f: Footballer, p: FootPicture, out = page()): string | null => {
  const key = store.next(on, f, p);
  if (key !== null) store.read(f, p, out, key);
  return key;
};

describe('the paint', () => {
  it('stops at three new pictures a frame, and six when it can’t wait', () => {
    const store = new FootballerFrames();
    const on = men.map(bare);
    store.begin(true);
    men.forEach((f, i) => turn(store, on[i]!, f, pic('run')));
    expect(store.stats().painted).toBe(men.length);
    for (let tick = 1; tick < 40; tick++) {
      const before = store.stats().painted;
      store.begin(false);
      men.forEach((f, i) => turn(store, on[i]!, f, pic('run', tick)));
      expect(store.stats().painted - before).toBeLessThanOrEqual(PAINT.hard);
    }
    const busy = store.stats().painted;
    store.begin(false);
    men.forEach((f, i) => turn(store, on[i]!, f, pic('tackle', 2)));
    expect(store.stats().painted - busy).toBe(PAINT.hard);
    expect(store.stats().most).toBe(PAINT.hard);
    store.begin(false);
    const calm = new FootballerFrames();
    const fresh = men.map(bare);
    calm.begin(true);
    men.forEach((f, i) => turn(calm, fresh[i]!, f, pic('jog')));
    const then = calm.stats().painted;
    calm.begin(false);
    men.forEach((f, i) => turn(calm, fresh[i]!, f, pic('jog', 1)));
    expect(calm.stats().painted - then).toBe(PAINT.most);
  });
  it('lets a kick past a queue of joggers', () => {
    const store = new FootballerFrames();
    const on = men.map(bare);
    store.begin(true);
    men.forEach((f, i) => turn(store, on[i]!, f, pic('jog')));
    store.begin(false);
    men.slice(0, 8).forEach((f, i) => turn(store, on[i]!, f, pic('jog', 1)));
    expect(turn(store, on[9]!, men[9]!, pic('dropPunt', 5))).toBe(store.key(men[9]!, pic('dropPunt', 5)));
  });
  it('has him wear the nearest picture that is ready, and then the right one', () => {
    const store = new FootballerFrames();
    const f = men[0]!, on = bare(), out = page();
    store.begin(true);
    for (const frame of [0, 3]) turn(store, on, f, pic('run', frame));
    const spend = (): void => men.slice(1, 1 + PAINT.hard).forEach((m, i) => turn(store, bare(), m, pic('tackle', i % 2)));
    store.begin(false);
    spend();
    expect(turn(store, on, f, pic('run', 1), out)).toBe(store.key(f, pic('run', 0)));
    expect(same(out, paintFootballer(f, pic('run', 0)))).toBe(true);
    expect(store.stats().stoodIn).toBe(1);
    store.begin(false);
    expect(turn(store, on, f, pic('run', 1), out)).toBe(store.key(f, pic('run', 1)));
    expect(same(out, paintFootballer(f, pic('run', 1)))).toBe(true);
    expect(store.next(on, f, pic('run', 1))).toBeNull();
  });
  it('never stands in a picture with the ball for one without', () => {
    const store = new FootballerFrames();
    const f = men[0]!, on = bare();
    store.begin(true);
    turn(store, on, f, pic('dropPunt', 4, { ball: true }));
    store.begin(false);
    men.slice(1, 1 + PAINT.hard).forEach((m) => turn(store, bare(), m, pic('tackle', 3)));
    expect(turn(store, on, f, pic('dropPunt', 5, { ball: true }))).toBeNull();
    store.begin(false);
    expect(turn(store, on, f, pic('dropPunt', 5, { ball: true }))).not.toBeNull();
  });
  it('gets to everybody before long', () => {
    const store = new FootballerFrames();
    const on = men.map(bare);
    store.begin(true);
    men.forEach((f, i) => turn(store, on[i]!, f, pic('jog')));
    for (let tick = 0; tick < 10; tick++) {
      store.begin(false);
      men.forEach((f, i) => turn(store, on[i]!, f, pic('jog', 5)));
    }
    men.forEach((f, i) => expect(on[i]!.shown).toBe(store.key(f, pic('jog', 5))));
  });
});

describe('what is kept', () => {
  it('comes back as it was painted, both ways round, and one drawing does for two where it can', () => {
    for (const f of [local[0]!, away[0]!, umpireLook('goal')]) for (const view of VIEWS) {
      const store = new FootballerFrames();
      const out = page();
      for (const left of [false, true, false, true]) {
        const p = pic('idle', 1, { view, left });
        store.read(f, p, out);
        // A sash and a number are why a man can't always be turned over: everybody else is his own mirror image.
        expect(same(out, paintFootballer(f, p)), `${f.id} ${view} ${left}`).toBe(true);
      }
      const once = f.kit.design !== 'sash' && !(view === 'back' && f.num !== undefined);
      expect(store.stats().painted, `${f.id} ${view}`).toBe(once ? 1 : 2);
    }
  });
  it('has a key for every different picture and only one for the same', () => {
    expect(pictureKey(pic('idle', 0, { tired: 1 }))).not.toBe(pictureKey(pic('idle')));
    expect(pictureKey(pic('run', 0, { tired: 1 }))).toBe(pictureKey(pic('run')));
    expect(pictureKey(pic('run', 13))).toBe(pictureKey(pic('run', 1)));
    expect(pictureKey(pic('receive', 1, { reach: 'high' }))).not.toBe(pictureKey(pic('receive', 1)));
    expect(pictureKey(pic('run', 1, { reach: 'high', push: 1, flat: true }))).toBe(pictureKey(pic('run', 1)));
    expect(pictureKey(pic('bodyUp', 1, { push: 1 }))).not.toBe(pictureKey(pic('bodyUp', 1, { push: -1 })));
    // Two pictures with one key have to be one picture.
    const seen = new Map<string, PixelBuffer>();
    for (const anim of ['idle', 'jog', 'walk', 'carry', 'receive', 'fumble', 'bodyUp', 'getUp', 'down', 'tackled', 'scoop', 'dropPunt'] as const) for (const ball of [false, true]) {
      for (const more of [{}, { tired: 1 }, { reach: 'high' }, { reach: 'low' }, { push: 1 }, { flat: true }, { blink: true }] as Partial<FootPicture>[]) for (const frame of [0, FRAMES[anim] - 1]) {
        const p = pic(anim, frame, { ball, ...more });
        const art = paintFootballer(men[1]!, p);
        const key = pictureKey(p);
        expect(same(seen.get(key) ?? art, art), key).toBe(true);
        seen.set(key, art);
      }
    }
  });
  it('is bounded', () => {
    const store = new FootballerFrames({ frames: 40, bytes: 60_000, heads: 6 });
    const out = page();
    for (const f of men.slice(0, 6)) for (let i = 0; i < 12; i++) store.read(f, pic('run', i), out);
    const s = store.stats();
    expect(s.kept).toBeLessThanOrEqual(40);
    expect(s.bytes).toBeLessThanOrEqual(60_000);
    expect(s.heads).toBeLessThanOrEqual(6);
    expect(s.evicted).toBeGreaterThan(0);
    expect(LIMITS.bytes).toBe(24 * 1024 * 1024);
    store.clear();
    expect(store.stats().bytes).toBe(0);
  });
});
