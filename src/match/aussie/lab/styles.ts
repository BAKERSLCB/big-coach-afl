// src/match/aussie/lab/styles.ts — the lab's own stylesheet, on the game's colour tokens.
const ID = 'aussie-lab-styles';
export function ensureAussieStyles(): void {
  if (document.getElementById(ID)) return;
  const s = document.createElement('style');
  s.id = ID;
  s.textContent = `
.aus-lab { position: absolute; inset: 0; pointer-events: none; overflow: hidden; color: var(--nrl-text); font-family: var(--nrl-f-label); user-select: none; -webkit-user-select: none; }
.aus-lab button, .aus-lab input, .aus-lab select { pointer-events: auto; touch-action: manipulation; }
.aus-top { position: absolute; top: calc(8px + var(--nrl-safe-t)); left: calc(10px + var(--nrl-safe-l)); max-width: calc(100% - 190px); }
.aus-score { display: inline-flex; align-items: stretch; background: var(--nrl-ink); border-radius: 8px; overflow: hidden; font-size: 17px; line-height: 1; }
.aus-score > span { padding: 8px 10px; display: inline-flex; gap: 8px; align-items: center; font-variant-numeric: tabular-nums; }
.aus-score b { font-size: 20px; }
.aus-score .aus-of { color: var(--nrl-text2); font-size: 14px; }
.aus-swatch { width: 12px; height: 18px; border-radius: 3px; border: 1px solid #fff8; box-sizing: border-box; }
.aus-score .aus-has { box-shadow: inset 0 -3px 0 #fff; }
.aus-line { margin-top: 6px; display: table; max-width: 100%; box-sizing: border-box; padding: 6px 10px; background: rgba(5,7,13,.82); border-radius: 8px; font-size: 17px; line-height: 1.2; }
.aus-map { position: absolute; top: calc(8px + var(--nrl-safe-t)); right: calc(10px + var(--nrl-safe-r)); width: 132px; height: 101px; background: rgba(5,7,13,.7); border-radius: 8px; }
.aus-bar { position: absolute; left: calc(10px + var(--nrl-safe-l)); right: calc(10px + var(--nrl-safe-r)); bottom: calc(8px + var(--nrl-safe-b)); display: flex; gap: 8px; align-items: center; }
.aus-bar .nrl-btn { min-width: 48px; min-height: 46px; }
.aus-bar .aus-gap { flex: 1; }
.aus-on { background: #fff !important; color: var(--nrl-ink) !important; }
.aus-wait { pointer-events: auto; display: flex; align-items: center; gap: 4px; padding-left: 12px; background: var(--nrl-ink); border-radius: 8px; font-size: 15px; min-height: 46px; }
.aus-tag { position: absolute; left: 0; top: 0; padding: 2px 7px 3px; border-radius: 5px; font-size: 15px; line-height: 1.15; white-space: nowrap; will-change: transform; border: 2px solid #14210f; }
.aus-tag.aus-next { background: rgba(5,7,13,.78) !important; color: #fff !important; border-color: #fff9; }
.aus-pop { position: absolute; left: 0; top: 0; white-space: nowrap; }
.aus-pop > i { display: block; font-style: normal; font-weight: 700; transform-origin: 50% 100%; color: #fff; text-shadow: 0 2px 0 #14210f, 2px 0 0 #14210f, -2px 0 0 #14210f, 0 -2px 0 #14210f, 0 4px 0 #0008; animation: aus-pop 1000ms cubic-bezier(.23,1,.32,1) both; font-size: 22px; }
.aus-pop.aus-big > i { font-size: 46px; letter-spacing: .02em; animation-duration: 1500ms; }
@keyframes aus-pop { 0% { opacity: 0; transform: translateY(10px) scale(.9); } 12% { opacity: 1; transform: none; } 78% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-8px); } }
@media (prefers-reduced-motion: reduce) { @keyframes aus-pop { 0%, 100% { opacity: 0; } 12%, 78% { opacity: 1; } } }
.aus-sheet { position: absolute; inset: 0; pointer-events: auto; background: var(--nrl-navy); display: flex; gap: 10px; padding: calc(8px + var(--nrl-safe-t)) calc(10px + var(--nrl-safe-r)) calc(8px + var(--nrl-safe-b)) calc(10px + var(--nrl-safe-l)); box-sizing: border-box; }
.aus-oval { position: relative; flex: 1 1 58%; min-width: 0; border-radius: 50%; background: repeating-linear-gradient(90deg, #3f7f3d 0 10%, #397537 10% 20%); border: 2px solid #f3f6ea; box-sizing: border-box; touch-action: none; }
.aus-oval::after { content: 'Kicking this way ▶'; position: absolute; left: 50%; top: 5px; transform: translateX(-50%); font-size: 12px; color: #fffc; white-space: nowrap; pointer-events: none; }
.aus-mag { position: absolute; width: 86px; height: 46px; margin: -23px 0 0 -43px; padding: 0 4px; border-radius: 8px; border: 2px solid #14210f; background: #fff; color: #14210f; font: inherit; font-size: 15px; line-height: 1.05; cursor: pointer; box-shadow: 0 2px 0 #0006; }
.aus-mag small { display: block; font-size: 11px; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aus-mag.aus-pick { outline: 3px solid var(--nrl-accent); outline-offset: 1px; }
.aus-mag.aus-over { outline: 3px dashed #fff; }
.aus-mag.aus-ghost::after { content: 'waiting'; position: absolute; top: -9px; right: -6px; padding: 1px 5px; font-size: 11px; background: var(--nrl-accent); color: var(--nrl-on-accent); border-radius: 6px; }
.aus-side { flex: 0 0 41%; max-width: 380px; display: flex; flex-direction: column; min-height: 0; }
.aus-read { flex: 1; min-height: 0; overflow-y: auto; font-size: 14px; line-height: 1.3; }
.aus-read h2 { margin: 0 0 4px; font-size: 18px; line-height: 1.15; }
.aus-read p { margin: 0 0 6px; color: var(--nrl-text2); }
.aus-read dl { margin: 0 0 6px; padding: 6px 8px; background: var(--nrl-raised); border-radius: 8px; }
.aus-read dt { font-size: 15px; color: #fff; }
.aus-read dd { margin: 0; color: var(--nrl-text2); }
.aus-up { color: var(--nrl-pos); font-weight: 700; }
.aus-down { color: var(--nrl-neg); font-weight: 700; }
.aus-acts { display: flex; gap: 8px; padding-top: 6px; }
.aus-acts .nrl-btn { flex: 1; min-height: 46px; padding: 0 8px; }
.aus-card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(480px, calc(100% - 24px)); max-height: calc(100% - 16px); overflow-y: auto; pointer-events: auto; background: var(--nrl-sheet); border-radius: 12px; padding: 14px 16px; box-sizing: border-box; font-size: 15px; }
.aus-card h2 { margin: 0 0 8px; font-size: 22px; line-height: 1.15; }
.aus-card table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.aus-card td { padding: 3px 0; } .aus-card td:not(:first-child) { text-align: right; width: 74px; }
.aus-card label { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 46px; }
.aus-card input[type=range] { flex: 1; min-height: 44px; }
.aus-card input[type=number], .aus-card select { min-height: 44px; font: inherit; font-size: 16px; background: var(--nrl-raised); color: #fff; border: 1px solid var(--nrl-line); border-radius: 8px; padding: 0 10px; max-width: 200px; }
.aus-card p { margin: 6px 0; color: var(--nrl-text2); }
`;
  document.head.append(s);
}
