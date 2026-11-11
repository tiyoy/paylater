import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FONT_OPTIONS, normalizeFontChoice } from './fonts.ts';

const layoutSource = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const initScript = layoutSource.match(/const themeInitScript = `([\s\S]*?)`;/)?.[1];

test('startup theme script applies the saved font to the document root', () => {
  assert.ok(initScript, 'theme initialization script should exist');
  assert.match(initScript, /setAttribute\(['"]data-font['"]/);
});

test('font options include the requested 17 families', () => {
  assert.deepEqual(
    FONT_OPTIONS.map(({ id }) => id),
    [
      'default',
      'pjs',
      'inter',
      'poppins',
      'nunito',
      'roboto',
      'lato',
      'worksans',
      'outfit',
      'quicksand',
      'spacegrotesk',
      'fraunces',
      'merriweather',
      'playfair',
      'sourceserif',
      'jetbrainsmono',
      'spacemono',
    ]
  );
});

test('legacy saved font choices migrate to their closest available family', () => {
  assert.equal(normalizeFontChoice('sans'), 'default');
  assert.equal(normalizeFontChoice('mono'), 'jetbrainsmono');
  assert.equal(normalizeFontChoice('handwriting'), 'nunito');
  assert.equal(normalizeFontChoice('rounded'), 'quicksand');
});

test('unknown saved font choices fall back to the system font', () => {
  assert.equal(normalizeFontChoice('not-a-font'), 'default');
  assert.equal(normalizeFontChoice('toString'), 'default');
  assert.equal(normalizeFontChoice(null), 'default');
});
