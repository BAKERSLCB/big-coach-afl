// src/match/aussie/view/scene.ts — the Aussie rules match on screen: the oval, 24 men, the
// ball, and the marks that say who has it and where it will come down. Words over the
// picture are overlay.ts. Everything is drawn from the runner's last two snapshots.
import Phaser from 'phaser';
import { toTexture, hexToInt } from '../../../art/pixel';
import { drawLivePlayer } from '../../../art/match/livePlayer';
import { kitFromColors, type Kit } from '../../../art/match/kit';
import { appearanceFor, CENTRE as SPRITE_CENTRE, FOOT, HEIGHT, WIDTH, type Appearance } from '../../../art/prototype/player';
import { screenDensity } from '../../../world/viewport';
import { CENTRE, HALF_GOAL, HALF_MOUTH, LENGTH, exitOf, type Side } from '../ground';
import type { AussieLab } from '../lab/controller';
import { flightDrop } from './flight';
import { follow, goingTo, shotFor, type Shot, type View } from './camera';
import { footyArt, groundArt, postArt, redFooty } from './art';
import { pictureKey, pictureOf } from './picture';
import { PZ, place } from './project';

export const SCENE_KEY = 'AussieLab';
export interface AussieSceneData { lab: AussieLab; view: () => View; /** After every frame, with the camera settled. */ onFrame: (scene: AussieScene) => void }

/** Beyond this from the ball a man keeps his looks and loses his detail: two running frames and no poses. He gets it back a little closer, so he never flickers. */
const DETAIL = 25;
const DETAIL_BACK = 23;
/** New poses painted in one frame, for men near the ball and for the rest. */
const NEAR_POSES = 4;
const FAR_POSES = 2;

export class AussieScene extends Phaser.Scene {
  private lab!: AussieLab;
  private data_!: AussieSceneData;
  private shot: Shot | null = null;
  private men: { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; look: Appearance; run: number; far: boolean; key: string }[] = [];
  private ball!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Image;
  private marks!: Phaser.GameObjects.Graphics;
  private kits!: Record<Side, Kit>;
  private inks!: Record<Side, number>;
  private lastTick = -1;
  private made = 0;
  /** Milliseconds the last frame's own work took (the lab's timing readout). */
  cost = 0;

  constructor() {
    super(SCENE_KEY);
  }

  init(data: AussieSceneData): void {
    this.data_ = data;
    this.lab = data.lab;
    this.shot = null;
    this.men = [];
    this.lastTick = -1;
  }

  create(): void {
    if (!this.textures.exists('aussie-ground')) {
      toTexture(this, 'aussie-ground', groundArt());
      toTexture(this, 'aussie-ball', footyArt());
    }
    this.add.image(0, 0, 'aussie-ground').setOrigin(0, 0).setDepth(-1000);
    const { home, away } = this.lab.sheets;
    this.kits = { home: kitFromColors(home.colours, `aussie-${home.id}`), away: kitFromColors(away.colours, `aussie-${away.id}`) };
    this.inks = { home: hexToInt(home.colours[0]), away: hexToInt(away.colours[0]) };
    for (const side of ['home', 'away'] as const) {
      const x = side === 'home' ? 0 : LENGTH;
      for (const off of [-HALF_MOUTH, -HALF_GOAL, HALF_GOAL, HALF_MOUTH]) {
        const tall = Math.abs(off) === HALF_GOAL;
        const key = `aussie-post-${this.lab.sheets[side].id}-${tall ? 1 : 0}`;
        if (!this.textures.exists(key)) toTexture(this, key, postArt(tall, this.inks[side]));
        const p = place({ x, y: CENTRE.y + off });
        this.add.image(Math.round(p.x), Math.round(p.y), key).setOrigin(0.5, 1).setDepth(p.y);
      }
    }
    if (!this.textures.exists('aussie-shade')) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0x10240f, 1).fillEllipse(11, 4, 20, 7).generateTexture('aussie-shade', 22, 8).destroy();
    }
    for (const m of this.lab.snap.men) {
      const f = this.lab.sheets[m.side].men[m.who]!;
      const stature = Math.max(-2, Math.min(2, Math.round((f.cm - 187) / 6)));
      this.men.push({
        sprite: this.add.image(0, 0, 'aussie-ball').setOrigin(SPRITE_CENTRE / WIDTH, FOOT / HEIGHT),
        shadow: this.add.image(0, 0, 'aussie-shade').setAlpha(0.35).setDepth(-500),
        look: { ...appearanceFor(`${this.lab.sheets[m.side].id}/${f.name}`), stature, number: m.who + 1 }, run: 0, far: false, key: '',
      });
    }
    this.marks = this.add.graphics().setDepth(-400);
    this.ballShadow = this.add.image(0, 0, 'aussie-shade').setAlpha(0.5).setScale(0.6).setDepth(-300);
    this.ball = this.add.image(0, 0, 'aussie-ball');
  }

  update(_time: number, delta: number): void {
    const began = performance.now();
    this.lab.update(delta);
    this.draw(delta);
    this.cost = performance.now() - began;
    this.data_.onFrame(this);
  }

  /** Where a point on the ground is on the page, CSS pixels. */
  toPage(at: { x: number; y: number }, lift = 0): { x: number; y: number } {
    const p = place(at, lift);
    const s = this.shot!;
    const v = this.data_.view();
    return { x: (p.x - s.x) * s.zoom + v.width / 2, y: (p.y - s.y) * s.zoom + v.height / 2 };
  }
  get texturesMade(): number {
    return this.made;
  }

  private draw(delta: number): void {
    const { prev, cur, alpha } = this.lab.runner;
    const jumped = cur.tick < this.lastTick || cur.tick > this.lastTick + 40;
    const a = prev.tick === cur.tick ? 1 : alpha;
    const mid = (u: number, v: number): number => u + (v - u) * a;
    const ballAt = { x: mid(prev.ball.x, cur.ball.x), y: mid(prev.ball.y, cur.ball.y) };

    const view = this.data_.view();
    const density = screenDensity();
    const want = shotFor(cur, view, 1 / density);
    this.shot = follow(this.shot ?? want, want, delta, !this.shot || jumped);
    this.cameras.main.setZoom(this.shot.zoom * density).centerOn(this.shot.x, this.shot.y);

    let painted = 0;
    for (const m of cur.men) {
      const was = prev.men[m.id]!;
      const mine = this.men[m.id]!;
      const at = { x: mid(was.x, m.x), y: mid(was.y, m.y) };
      if (cur.tick !== this.lastTick && !jumped) mine.run += Math.sqrt((m.x - was.x) ** 2 + (m.y - was.y) ** 2) * Math.max(1, cur.tick - this.lastTick);
      const away = Math.sqrt((at.x - ballAt.x) ** 2 + (at.y - ballAt.y) ** 2);
      mine.far = away > (mine.far ? DETAIL_BACK : DETAIL);
      const p = pictureOf(cur, m, mine.run);
      if (mine.far) {
        p.frame = p.frame % 6 < 3 ? 0 : 3;
        p.stride = p.stride < 0 ? -1 : p.frame;
        if (p.action !== 'run') p.action = p.stride < 0 ? 'idle' : 'run';
      }
      const key = `aussie:${pictureKey(`${this.lab.sheets[m.side].id}-${m.who}`, p)}`;
      if (key !== mine.key) {
        if (!this.textures.exists(key)) {
          // Painting a new pose is the dear part of a frame. Past a few, a man holds his last one for a frame.
          if (!mine.key || painted < (mine.far ? FAR_POSES : NEAR_POSES)) {
            painted++;
            const buf = drawLivePlayer(mine.look, this.kits[m.side], p.action, p.frame, p.facing, p.possession, p.stride);
            toTexture(this, key, p.possession ? redFooty(buf) : buf);
            this.made++;
          }
        }
        if (this.textures.exists(key)) {
          mine.sprite.setTexture(key);
          mine.key = key;
        }
      }
      const s = place(at);
      mine.sprite.setFlipX(p.left).setPosition(Math.round(s.x), Math.round(s.y - p.jump * PZ)).setDepth(s.y + (p.jump > 0.5 ? 6 : 0));
      // His feet stay put when he turns round.
      mine.sprite.setOrigin(p.left ? 1 - SPRITE_CENTRE / WIDTH : SPRITE_CENTRE / WIDTH, FOOT / HEIGHT);
      mine.shadow.setPosition(Math.round(s.x), Math.round(s.y));
    }
    this.lastTick = cur.tick;

    // The ball, when nobody has it in his hands.
    const held = cur.ball.holder !== null;
    const lift = mid(prev.ball.lift, cur.ball.lift);
    const ground = place(ballAt);
    this.ball.setVisible(!held).setPosition(Math.round(ground.x), Math.round(ground.y - lift * PZ) - 3).setDepth(ground.y + 2).setAngle(cur.ball.flight ? ((cur.tick + a) * 34) % 360 : 0).setScale(1.25);
    this.ballShadow.setVisible(!held).setPosition(Math.round(ground.x), Math.round(ground.y));

    this.drawMarks(ballAt, a);
  }

  /** The ring under the man with the ball, the line of the kick and the ring where it lands. */
  private drawMarks(ballAt: { x: number; y: number }, a: number): void {
    const g = this.marks.clear();
    const cur = this.lab.snap;
    const f = cur.ball.flight;
    if (cur.ball.holder !== null && cur.phase === 'play') {
      const side = cur.men[cur.ball.holder]!.side;
      const p = place(ballAt);
      g.lineStyle(5, 0x14210f, 0.8).strokeEllipse(p.x, p.y, 34, 17);
      g.lineStyle(3, this.inks[side], 1).strokeEllipse(p.x, p.y, 34, 17);
      g.lineStyle(1, 0xffffff, 1).strokeEllipse(p.x, p.y, 38, 20);
      // The way his side is kicking.
      const d = side === 'home' ? 1 : -1;
      g.fillStyle(0xffffff, 1).fillTriangle(p.x + d * 24, p.y - 5, p.x + d * 24, p.y + 5, p.x + d * 32, p.y);
    }
    const to = goingTo(cur);
    if (f && to && (f.what === 'kick' || f.what === 'shot')) {
      const left = flightDrop(f, exitOf(f.from, f.to)?.t ?? 1, cur.tick - 1 + a);
      const p = place(to);
      const b = place(ballAt);
      const ink = cur.ball.side ? this.inks[cur.ball.side] : 0xffffff;
      for (let i = 1; i < 14; i += 2) {
        const at = (k: number) => ({ x: b.x + (p.x - b.x) * k, y: b.y + (p.y - b.y) * k });
        const u = at(i / 14);
        const v = at((i + 1) / 14);
        g.lineStyle(2, 0xffffff, 0.75).lineBetween(u.x, u.y, v.x, v.y);
      }
      // It closes as the ball comes down.
      const r = 15 + 26 * left;
      g.lineStyle(5, 0x14210f, 0.7).strokeEllipse(p.x, p.y, r * 2, r);
      g.lineStyle(3, 0xffffff, 1).strokeEllipse(p.x, p.y, r * 2, r);
      g.fillStyle(ink, 0.55).fillEllipse(p.x, p.y, 26, 13);
      g.lineStyle(2, 0xffffff, 1).strokeEllipse(p.x, p.y, 26, 13);
    } else if (cur.ball.holder === null && cur.phase === 'play' && !f) {
      const p = place(ballAt);
      g.lineStyle(4, 0x14210f, 0.7).strokeEllipse(p.x, p.y, 26, 13);
      g.lineStyle(2, 0xffffff, 1).strokeEllipse(p.x, p.y, 26, 13);
    }
  }
}
