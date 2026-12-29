// scripts/lab-page.ts — `npm run lab:page`: the Aussie rules lab as one self-contained file,
// dist-lab/index.html. Nothing deploys from this repository yet, so this is how the match gets
// onto a phone: open the file, or host it anywhere that serves a page.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const result = await build({
  root, configFile: false, logLevel: 'warn', publicDir: false,
  define: { __NRL_PLATFORM__: JSON.stringify('web'), 'import.meta.env.VITE_RELEASE': '""' },
  build: {
    write: false, assetsInlineLimit: Number.MAX_SAFE_INTEGER, cssCodeSplit: false, modulePreload: false,
    rollupOptions: { input: `${root}src/match/aussie/lab/page.ts`, output: { inlineDynamicImports: true, format: 'iife' } },
  },
});
const out = (Array.isArray(result) ? result : [result]).flatMap((r) => ('output' in r ? r.output : []));
const js = out.flatMap((f) => (f.type === 'chunk' ? [f.code] : [])).join('\n');
const css = out.flatMap((f) => (f.type === 'asset' && f.fileName.endsWith('.css') ? [String(f.source)] : [])).join('\n');
const left = out.filter((f) => f.type === 'asset' && !f.fileName.endsWith('.css')).map((f) => f.fileName);
if (left.length) throw new Error(`These did not fit in the page: ${left.join(', ')}`);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Aussie rules lab</title>
<meta name="claude:search" content="A playable test of an Aussie rules football match in pixel art. Two made-up teams of twelve play ten passages from a centre bounce to a score, and you coach one of them: swap two players on a magnet board and see what it does at both ends of the ground. A side-on oval with a map in the corner, best on a phone turned sideways.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<style>
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; font-size: 16px; }
html, body { margin: 0; height: 100%; background: #a88b5e; overflow: hidden; overscroll-behavior: none; }
body { font-family: Inter, system-ui, sans-serif; color: #fff; }
canvas { image-rendering: pixelated; }
#game-root, #ui-root { position: absolute; inset: 0; }
#game-root canvas { display: block; touch-action: none; }
#ui-root { pointer-events: none; }
${css}
</style>
</head>
<body>
<div id="game-root"></div>
<div id="ui-root"></div>
<script>
${js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}
</script>
</body>
</html>
`;
mkdirSync(`${root}dist-lab`, { recursive: true });
writeFileSync(`${root}dist-lab/index.html`, html);
console.log(`dist-lab/index.html, ${(html.length / 1e6).toFixed(1)} MB`);
