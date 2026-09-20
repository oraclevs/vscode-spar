const assert = require('node:assert/strict');
const test = require('node:test');
const { loadTs } = require('./helpers/load-ts');

const { chooseSparTheme } = loadTs('themeChoice.ts');

test('dark and high-contrast dark editors are offered Spar Dark', () => {
  assert.equal(chooseSparTheme(2, 'Default Dark Modern'), 'Spar Dark');
  assert.equal(chooseSparTheme(3, 'Default High Contrast'), 'Spar Dark');
});

test('light editors are offered Spar Light', () => {
  assert.equal(chooseSparTheme(1, 'Default Light Modern'), 'Spar Light');
  assert.equal(chooseSparTheme(4, 'Default High Contrast Light'), 'Spar Light');
});

test('nothing is offered when a Spar theme is already active', () => {
  assert.equal(chooseSparTheme(2, 'Spar Dark'), undefined);
  assert.equal(chooseSparTheme(1, 'Spar Light'), undefined);
});
