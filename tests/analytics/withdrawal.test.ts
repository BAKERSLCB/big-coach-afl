import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { __analyticsStatus, __resetAnalytics, setShareStats, startErrorReporting, type ClientLoader } from '../../src/analytics';
import { keepShareChoice } from '../../src/analytics/consent';
import { stubLocalStorage } from '../commercial/memStorage';

const env = { VITE_POSTHOG_KEY: 'phc_TESTtoken0123456789abcdef' };
const now = (run: () => void) => run();
beforeEach(() => {
  stubLocalStorage();
  __resetAnalytics();
  keepShareChoice('yes');
});
afterEach(() => {
  __resetAnalytics();
  vi.unstubAllGlobals();
});

it('does not fetch the SDK after withdrawal during the idle wait', async () => {
  let idle!: () => void;
  const load = vi.fn<ClientLoader>();
  const start = startErrorReporting({ env, load, defer: run => { idle = run; } });
  setShareStats(false);
  idle();
  await start;
  expect(load).not.toHaveBeenCalled();
});

it.each(['resolve', 'reject'])('ignores a late %s from an earlier opt-in', async result => {
  const createClient = vi.fn(() => ({ capture: vi.fn() }));
  let settle!: () => void;
  const load: ClientLoader = () => new Promise((resolve, reject) => {
    settle = () => result === 'resolve' ? resolve({ createClient }) : reject(new Error('offline'));
  });
  const earlier = startErrorReporting({ env, load, defer: now });
  await Promise.resolve();
  setShareStats(false);
  keepShareChoice('yes');
  const stop = vi.fn();
  let idle!: () => void;
  const current = startErrorReporting({ env, defer: run => { idle = run; },
    load: async () => ({ createClient: () => ({ capture: vi.fn(), stop }) }) });
  settle();
  await earlier;
  expect(createClient).not.toHaveBeenCalled();
  expect(__analyticsStatus().status).toBe('loading');
  idle();
  await current;
  setShareStats(false);
  expect(stop).toHaveBeenCalledTimes(1);
});
