// src/match/aussie/lab/boot.ts — `/#aussielab`: ten passages to watch and coach. The address
// carries the teams, seed, moment and every swap, so a copied link is the same match.
import Phaser from 'phaser';
import { bus } from '../../../core/events';
import { button, el, ensureStyles, getRoot } from '../../../ui/dom';
import { guardGameLoop } from '../../../ui/gameLoop';
import { initLandscapeGuard } from '../../../ui/orientation';
import { initToasts } from '../../../ui/toasts';
import { densityScaleConfig, trackDensity } from '../../../world/density';
import { knobsText } from '../../lab/runControl';
import type { RunSpeed } from '../../core/engine';
import { AUSSIE, applyAussie, checkAussie } from '../knobs';
import { TEAMS } from '../sheets';
import type { Side } from '../ground';
import { points } from '../state';
import { Minimap } from '../view/minimap';
import { Overlay } from '../view/overlay';
import { AussieScene, SCENE_KEY, type AussieSceneData } from '../view/scene';
import { lineFor, reportOf, scoreText, stateLine } from '../view/words';
import { openBoard } from './boardSheet';
import { AussieLab, parseAussieHash, type AussieLabParams } from './controller';
import { ensureAussieStyles } from './styles';

const SPEEDS: readonly RunSpeed[] = [0.5, 1, 2];

/** `standalone`: the page is only the lab, somewhere its address cannot carry a match (npm run lab:page). */
export function bootAussieLab(standalone = false): void {
  const address = (hash: string): void => {
    if (!standalone) history.replaceState(null, '', hash);
  };
  ensureStyles();
  ensureAussieStyles();
  document.title = 'Aussie rules lab';
  let game: Phaser.Game | null = null;
  let blocked = false;
  let syncLoop: (() => void) | undefined;
  const block = (on: boolean) => (): void => {
    blocked = on;
    syncLoop?.();
  };
  initLandscapeGuard({ onBlock: block(true), onUnblock: block(false) });
  initToasts(getRoot());
  const notify = (text: string): void => bus.emit('ui:notify', { text, kind: 'info' });
  let undoKnobs: (() => void) | null = null;
  let speed: RunSpeed = 1;

  const start = (params: AussieLabParams, playing: boolean): void => {
    undoKnobs?.();
    undoKnobs = null;
    if (params.knobs) {
      const bad = checkAussie(params.knobs);
      if (bad.length) notify(`Knobs ignored: ${bad.join('; ')}`);
      else undoKnobs = applyAussie(params.knobs);
    }
    const lab = new AussieLab(params);
    const { home, away } = lab.sheets;
    getRoot().querySelector('.aus-lab')?.remove();

    // The score, the line under it and the map.
    const cell = (side: Side) => {
      const t = lab.sheets[side];
      const goals = el('span');
      const total = el('b');
      const swatch = el('i', { class: 'aus-swatch', attrs: { style: `background:${t.colours[0]}` } });
      const node = el('span', { attrs: { 'aria-label': t.name } }, ...(side === 'home' ? [swatch, t.short, goals, total, '▶'] : ['◀', swatch, t.short, goals, total]));
      return { node, goals, total };
    };
    const cells = { home: cell('home'), away: cell('away') };
    const of = el('span', { class: 'aus-of' });
    const line = el('div', { class: 'aus-line' });
    const map = new Minimap({ home: home.colours[0], away: away.colours[0] });
    const overlay = new Overlay(lab);

    // The controls.
    const play = button('Pause', () => {
      lab.toggle();
      sync();
    });
    const speeds = SPEEDS.map((s) => button(s === 0.5 ? '½×' : `${s}×`, () => {
      speed = s;
      lab.setSpeed(s);
      sync();
    }));
    const waitText = el('span');
    const wait = el('div', { class: 'aus-wait' }, waitText, button('Cancel', () => {
      lab.cancel();
      sync();
    }));
    const board = button('Magnet board', () => openSheet(), { class: 'nrl-btn-primary' });
    const more = button('More', () => openMore());
    const bar = el('div', { class: 'aus-bar' }, play, ...speeds, el('span', { class: 'aus-gap' }), wait, board, more);
    const root = el('div', { class: 'aus-lab' }, overlay.root,
      el('div', { class: 'aus-top' }, el('div', { class: 'aus-score' }, cells.home.node, cells.away.node, of), line), map.canvas, bar);
    getRoot().append(root);

    let said = '';
    let ended = false;
    let cover: HTMLElement | null = null;
    const put = (node: HTMLElement, text: string): void => {
      if (node.textContent !== text) node.textContent = text;
    };
    const sync = (): void => {
      const s = lab.snap;
      const has = s.ball.holder !== null ? s.men[s.ball.holder]!.side : null;
      for (const side of ['home', 'away'] as const) {
        put(cells[side].goals, scoreText(s.score[side]));
        put(cells[side].total, String(points(s.score[side])));
        cells[side].node.classList.toggle('aus-has', has === side);
      }
      put(of, `${s.passage} of ${AUSSIE.passage.count}`);
      put(line, said || stateLine(s, lab.sheets));
      line.style.display = line.textContent ? '' : 'none';
      put(play, lab.runner.playing ? 'Pause' : 'Play');
      SPEEDS.forEach((v, i) => {
        speeds[i]!.classList.toggle('aus-on', speed === v);
        speeds[i]!.setAttribute('aria-pressed', String(speed === v));
      });
      const p = lab.pending();
      wait.style.display = p ? '' : 'none';
      if (p) put(waitText, `${home.men[p[0]]!.name} and ${home.men[p[1]]!.name} swap next`);
      map.draw(s);
    };
    lab.runner.onEvents = (events) => {
      if (events.some((e) => e.kind === 'passage')) said = '';
      for (const e of events) {
        said = lineFor(e, lab.sheets) ?? said;
      }
      overlay.events(events, performance.now());
    };

    /** Put something over the match: it waits underneath and goes on from where it was. */
    const uncover = (): void => {
      cover?.remove();
      cover = null;
      bar.inert = false;
    };
    const coverWith = (node: HTMLElement): void => {
      uncover();
      cover = node;
      bar.inert = true;
      root.append(node);
      node.querySelector<HTMLElement>('button, input, select')?.focus({ preventScroll: true });
    };
    const openSheet = (): void => {
      const was = lab.runner.playing;
      lab.pause();
      coverWith(openBoard(lab, () => {
        uncover();
        if (was) lab.play();
        sync();
        board.focus({ preventScroll: true });
      }));
      sync();
    };
    const again = (over: Partial<AussieLabParams>): void => start({ ...params, seed: lab.seed, tick: 0, swaps: [...lab.log], ...over }, true);
    const openMore = (): void => {
      const was = lab.runner.playing;
      lab.pause();
      const close = (): void => {
        uncover();
        if (was) lab.play();
        sync();
      };
      const scrub = el('input', { attrs: { type: 'range', min: '0', max: String(Math.max(1, lab.runner.maxTick)), value: String(lab.tick), 'aria-label': 'Go back to a moment' } });
      scrub.addEventListener('change', () => {
        lab.seek(Number(scrub.value));
        said = '';
        overlay.clear();
        ended = false;
        sync();
      });
      const seed = el('input', { attrs: { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: String(lab.seed) } });
      const team = (side: Side): HTMLSelectElement => {
        const s = el('select', {}, ...Object.values(TEAMS).map((t) => el('option', { text: t.name, attrs: { value: t.id } })));
        s.value = params[side];
        return s;
      };
      const h = team('home');
      const a = team('away');
      const card = el('div', { class: 'aus-card', attrs: { role: 'dialog', 'aria-label': 'More' } },
        el('label', {}, 'Go back', scrub), el('label', {}, 'Your side', h), el('label', {}, 'Their side', a), el('label', {}, 'Match number', seed),
        ...(params.knobs ? [el('p', { text: `Knobs: ${knobsText(params.knobs)}` })] : []),
        el('div', { class: 'aus-acts' },
          button('Close', close),
          ...(standalone ? [] : [button('Copy link', () => {
            const url = `${location.href.split('#')[0]}${lab.hash()}`;
            void navigator.clipboard?.writeText(url).then(() => notify('Link to this moment copied.'), () => notify('Could not copy. The address bar has it.'));
            address(lab.hash());
          })]),
          button('Start this match', () => {
            const n = Math.floor(Number(seed.value));
            start({ ...params, home: h.value, away: a.value, seed: n > 0 ? n : 1, tick: 0, swaps: [] }, true);
          }, { class: 'nrl-btn-primary' })));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') close();
      });
      coverWith(card);
      sync();
    };
    const showEnd = (): void => {
      const s = lab.snap;
      const moved = [...new Set(lab.runner.history.filter((e) => e.kind === 'swap' && e.side === 'home').flatMap((e) => [e.man!, e.other!]))];
      const r = reportOf(lab.runner.history, lab.sheets, moved);
      const [x, y] = [points(s.score.home), points(s.score.away)];
      const row = (label: string, v: Record<Side, number>): HTMLElement => el('tr', {}, el('td', { text: label }), el('td', { text: String(v.home) }), el('td', { text: String(v.away) }));
      coverWith(el('div', { class: 'aus-card', attrs: { role: 'dialog', 'aria-label': 'Ten passages done' } },
        el('h2', { text: x === y ? `All square, ${x} each` : `${x > y ? home.name : away.name} by ${Math.abs(x - y)}` }),
        el('table', {}, el('tr', {}, el('td'), el('td', { text: home.short }), el('td', { text: away.short })),
          row('Points', { home: x, away: y }), row('Marks inside 50', r.inside), row('Contested marks', r.contested), row('Tackles', r.tackles)),
        ...r.men.map((m) => el('p', { text: `${m.name}: ${m.marks} ${m.marks === 1 ? 'mark' : 'marks'}, ${m.goals} ${m.goals === 1 ? 'goal' : 'goals'}.` })),
        el('div', { class: 'aus-acts' },
          button('Watch again', () => again({})),
          ...(lab.log.length ? [button('Same ten, no swaps', () => again({ swaps: [] }))] : []),
          button('Ten more', () => again({ seed: lab.seed + 1, swaps: [] }), { class: 'nrl-btn-primary' }))));
    };

    const view = () => ({ width: window.innerWidth, height: window.innerHeight, top: 40, bottom: 58 });
    const data: AussieSceneData = {
      lab, view,
      onFrame: (scene) => {
        overlay.frame(scene, performance.now(), window.innerWidth);
        sync();
        if (lab.runner.finished && !ended) {
          ended = true;
          showEnd();
        }
      },
    };
    lab.setSpeed(speed);
    address(lab.hash(false));
    if (!game) {
      game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game-root', backgroundColor: '#a88b5e', pixelArt: true, roundPixels: true, scale: densityScaleConfig(), scene: [] });
      trackDensity(game);
      syncLoop = guardGameLoop(game, () => blocked);
      game.scene.add(SCENE_KEY, AussieScene, true, data);
    } else {
      game.scene.stop(SCENE_KEY);
      game.scene.start(SCENE_KEY, data);
    }
    if (playing) lab.play();
    sync();
    // For automation and frame timing. This page is never in a release build.
    (window as unknown as { __aussielab?: unknown }).__aussielab = { game, lab };
  };

  const params = parseAussieHash(location.hash);
  start(params, params.tick === 0);
}
