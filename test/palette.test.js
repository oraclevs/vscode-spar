const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const palette = JSON.parse(fs.readFileSync(path.join(root, 'palette', 'palette.json'), 'utf8'));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('every role that has a colour in one set has it in all three', () => {
  const names = (set) => Object.keys(palette.colors[set]).sort();
  assert.deepEqual(names('dark'), names('universal'));
  assert.deepEqual(names('light'), names('universal'));
  for (const name of names('universal')) assert.ok(palette.roles[name], `no role definition for ${name}`);
});

test('theme-independent defaults are readable on both dark and light editors', () => {
  for (const [name, color] of Object.entries(palette.colors.universal)) {
    for (const background of palette.backgrounds.universal) {
      assert.ok(contrast(color, background) >= 3.0, `${name} ${color} on ${background} = ${contrast(color, background).toFixed(2)}`);
    }
  }
});

test('dark and light palettes are bright enough to read comfortably (WCAG AAA, 7:1)', () => {
  for (const set of ['dark', 'light']) {
    for (const [name, color] of Object.entries(palette.colors[set])) {
      for (const background of palette.backgrounds[set]) {
        const ratio = contrast(color, background);
        assert.ok(ratio >= 7.0, `${set} ${name} ${color} on ${background} = ${ratio.toFixed(2)}`);
      }
    }
  }
});

test('generated palette outputs are up to date', () => {
  cp.execFileSync(process.execPath, [path.join(root, 'scripts', 'build-palette.js'), '--check'], { stdio: 'pipe' });
});

test('built-in and user-defined types use different colours', () => {
  const u = palette.colors.universal;
  assert.notEqual(u['type.builtin'], u['type.user']);
  assert.notEqual(u['function.builtin'], u['function.user']);
  assert.notEqual(u['keyword.declaration'], u['keyword.control']);
});

test('manifest defaults are language-scoped so other languages are untouched', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const defaults = manifest.contributes.configurationDefaults;
  for (const selector of Object.keys(defaults['editor.semanticTokenColorCustomizations'].rules)) {
    assert.ok(selector.endsWith(':spar'), `semantic rule ${selector} is not scoped to spar`);
  }
  for (const rule of defaults['editor.tokenColorCustomizations'].textMateRules) {
    for (const scope of rule.scope) assert.ok(scope.startsWith('source.spar '), `TextMate scope ${scope} is not scoped to spar`);
  }
  assert.deepEqual(manifest.contributes.themes.map((theme) => theme.label), ['Spar Dark', 'Spar Light']);
});
