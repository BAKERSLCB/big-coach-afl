// #455. Run after e2e:analytics (its fake-token build), or pass a local dist.
// All requests are intercepted. Failures, attempts and aborts never reach a server.
import assert from 'node:assert/strict';
import { join, resolve, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';

const root = resolve(process.argv[2] ?? join(process.env.E2E_OUT ?? 'e2e-output', 'dist-analytics'));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
const origin = 'https://localhost';
const key = 'nrlsim.shareStats';
const failures = [];
try {
  for (const scenario of ['failed', 'in-flight', 'other-tab']) {
    const ctx = await browser.newContext({
      serviceWorkers: 'block', hasTouch: true, viewport: { width: 844, height: 390 },
      userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
    });
    await ctx.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
      const original = window.fetch;
      window.attempts = [];
      window.fetch = (url, options) => {
        if (String(url).startsWith('https://eu.i.posthog.com/')) {
          const entry = { consent: localStorage.getItem('nrlsim.shareStats'), aborted: false };
          window.attempts.push(entry);
          options?.signal?.addEventListener('abort', () => { entry.aborted = true; });
        }
        return original(url, options);
      };
    });
    const events = [];
    let withdrawn = false;
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    await ctx.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origin) {
        if (url.pathname === '/blank') return route.fulfill({ contentType: 'text/html', body: 'blank' });
        const path = resolve(root, url.pathname === '/' ? 'index.html' : '.' + url.pathname);
        if (!path.startsWith(root + sep)) return route.abort();
        return route.fulfill({ path }).catch(() => route.abort());
      }
      if (url.origin !== 'https://eu.i.posthog.com') return route.abort();
      const b = req.postDataBuffer();
      const event = JSON.parse((b[0] === 31 ? gunzipSync(b) : b).toString());
      for (const e of Array.isArray(event) ? event : event.batch ?? [event]) {
        events.push({ name: e.event, code: e.properties.failure_code, withdrawn });
      }
      if (scenario !== 'failed') await hold;
      await route.abort('internetdisconnected').catch(() => {});
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin + '/?analytics-probe=handled');
    await page.locator('[data-share-ask]').getByRole('button', { name: 'Share stats' }).click();
    if (await page.locator('[data-nrl-prologue-start]').count()) await page.locator('[data-nrl-back]').click();
    await page.locator('[data-nrl-settings]').first().click();
    for (let n = 0; n < 150 && !events.some(e => e.code === 'synthetic_probe'); n++) await page.waitForTimeout(100);
    assert.ok(events.some(e => e.name === '$exception' && e.code === 'synthetic_probe'), 'positive control');
    if (scenario === 'other-tab') {
      const other = await ctx.newPage();
      await other.goto(origin + '/blank');
      await other.evaluate(k => localStorage.setItem(k, 'no'), key);
    } else {
      await page.locator('[aria-label="Share play stats"]').click();
    }
    assert.equal(await page.evaluate(k => localStorage.getItem(k), key), 'no');
    withdrawn = true;
    await page.waitForTimeout(100);
    release();
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.waitForTimeout(6500); // beyond maximum first jitter and two SDK polls
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(500);
    const attempts = await page.evaluate(() => window.attempts);
    await page.reload();
    await page.waitForTimeout(1200);
    console.log(scenario, { events, attempts });
    if (events.some(e => e.withdrawn) || attempts.some(a => a.consent !== 'yes')) failures.push(scenario + ': late request');
    if (scenario !== 'failed' && !attempts.some(a => a.aborted)) failures.push(scenario + ': not cancelled');
    await ctx.close();
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
