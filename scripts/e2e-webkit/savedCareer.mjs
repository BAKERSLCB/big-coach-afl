import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** A saved career from tests/fixtures/saves (written by scripts/save-captures.ts), e.g. savedText('au-week-6'). */
export const savedText = name =>
  gunzipSync(readFileSync(new URL(`../../tests/fixtures/saves/${name}.json.gz`, import.meta.url))).toString('utf8');
