const assert = require('node:assert/strict');
const test = require('node:test');
const { loadTs } = require('./helpers/load-ts');

const { planColorUpdate, planColorReset, paletteKindFor } = loadTs('colorPlan.ts');

const dark = {
  semantic: { 'keyword:spar': '#F7A2C6', 'shellFlag:spar': '#D7BB06' },
  textMate: [
    { name: 'spar:keyword.control', scope: ['source.spar keyword.control'], settings: { foreground: '#F7A2C6' } },
  ],
};
const light = {
  semantic: { 'keyword:spar': '#8C1245', 'shellFlag:spar': '#534904' },
  textMate: [
    { name: 'spar:keyword.control', scope: ['source.spar keyword.control'], settings: { foreground: '#8C1245' } },
  ],
};

test('theme kinds map to the right palette (high contrast follows its base)', () => {
  assert.equal(paletteKindFor(1), 'light');
  assert.equal(paletteKindFor(4), 'light');
  assert.equal(paletteKindFor(2), 'dark');
  assert.equal(paletteKindFor(3), 'dark');
});

test('a fresh apply writes every rule and records what it wrote', () => {
  const plan = planColorUpdate(dark, { semantic: undefined, textMate: undefined }, undefined);
  assert.deepEqual(plan.semantic.rules, dark.semantic);
  assert.equal(plan.textMate.textMateRules.length, 1);
  assert.deepEqual(plan.written.semantic, dark.semantic);
});

test('switching palette replaces our own rules and keeps everything else', () => {
  const first = planColorUpdate(dark, {
    semantic: { rules: { 'comment': '#00FF00' }, enabled: true },
    textMate: { textMateRules: [{ scope: 'markup.bold', settings: { fontStyle: 'bold' } }] },
  }, undefined);
  const second = planColorUpdate(light, { semantic: first.semantic, textMate: first.textMate }, first.written);
  assert.equal(second.semantic.rules['keyword:spar'], '#8C1245');
  assert.equal(second.semantic.rules.comment, '#00FF00', 'a foreign rule must survive');
  assert.equal(second.semantic.enabled, true);
  const spar = second.textMate.textMateRules.filter((rule) => rule.name === 'spar:keyword.control');
  assert.equal(spar.length, 1);
  assert.equal(spar[0].settings.foreground, '#8C1245');
  assert.ok(second.textMate.textMateRules.some((rule) => rule.scope === 'markup.bold'));
});

test('a colour the user customised is never overwritten', () => {
  const first = planColorUpdate(dark, { semantic: undefined, textMate: undefined }, undefined);
  const edited = JSON.parse(JSON.stringify(first));
  edited.semantic.rules['shellFlag:spar'] = '#123456';
  edited.textMate.textMateRules[0].settings.foreground = '#654321';
  const second = planColorUpdate(light, { semantic: edited.semantic, textMate: edited.textMate }, first.written);
  assert.equal(second.semantic.rules['shellFlag:spar'], '#123456');
  assert.equal(second.semantic.rules['keyword:spar'], '#8C1245', 'untouched rules still follow the palette');
  assert.equal(second.textMate.textMateRules.find((rule) => rule.name === 'spar:keyword.control').settings.foreground, '#654321');
});

test('reset removes only our unmodified rules', () => {
  const first = planColorUpdate(dark, {
    semantic: { rules: { comment: '#00FF00' } },
    textMate: { textMateRules: [{ scope: 'markup.bold', settings: { fontStyle: 'bold' } }] },
  }, undefined);
  const reset = planColorReset({ semantic: first.semantic, textMate: first.textMate }, first.written);
  assert.deepEqual(reset.semantic.rules, { comment: '#00FF00' });
  assert.deepEqual(reset.textMate.textMateRules, [{ scope: 'markup.bold', settings: { fontStyle: 'bold' } }]);
});

test('applying the same palette twice is a no-op', () => {
  const first = planColorUpdate(dark, { semantic: undefined, textMate: undefined }, undefined);
  const again = planColorUpdate(dark, { semantic: first.semantic, textMate: first.textMate }, first.written);
  assert.deepEqual(again.semantic, first.semantic);
  assert.deepEqual(again.textMate, first.textMate);
});
