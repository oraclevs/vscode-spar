const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const snippets = JSON.parse(fs.readFileSync(path.join(root, 'snippets', 'spar.json'), 'utf8'));
const languageConfiguration = JSON.parse(fs.readFileSync(path.join(root, 'language-configuration.json'), 'utf8'));

test('version and identity', () => {
  assert.equal(manifest.version, '0.6.14');
  assert.equal(manifest.name, 'vscode-spar');
  assert.equal(manifest.publisher, 'spar-lang');
});

test('canonical project metadata files use the Spar language', () => {
  const language = manifest.contributes.languages.find((item) => item.id === 'spar');
  assert.deepEqual(language.filenames, ['SparManifest.spar', 'SparLock.spar']);
});

test('declares every server token type the palette colours', () => {
  const declared = new Set(manifest.contributes.semanticTokenTypes.map((type) => type.id));
  for (const id of ['declarationKeyword', 'shellCommand', 'shellBuiltin', 'shellArgument', 'shellFlag',
    'shellOperator', 'shellRedirect', 'shellEnvironment', 'shellInterpolation', 'section', 'task', 'taskField', 'functionGroup']) {
    assert.ok(declared.has(id), `missing semantic token type ${id}`);
  }
  const modifiers = new Set(manifest.contributes.semanticTokenModifiers.map((modifier) => modifier.id));
  for (const id of ['resolved', 'unresolved']) assert.ok(modifiers.has(id), `missing modifier ${id}`);
});

test('every palette semantic selector names a declared or standard token type', () => {
  const standard = new Set(['keyword', 'type', 'enum', 'typeParameter', 'enumMember', 'function', 'parameter',
    'property', 'namespace', 'variable']);
  const declared = new Set(manifest.contributes.semanticTokenTypes.map((type) => type.id));
  const rules = manifest.contributes.configurationDefaults['editor.semanticTokenColorCustomizations'].rules;
  for (const selector of Object.keys(rules)) {
    const type = selector.replace(/:spar$/, '').split('.')[0];
    assert.ok(standard.has(type) || declared.has(type), `${selector} uses unknown token type ${type}`);
  }
});

test('Spar language defaults enable the intelligence features the server relies on', () => {
  const defaults = manifest.contributes.configurationDefaults['[spar]'];
  assert.equal(defaults['editor.formatOnSave'], true);
  assert.equal(defaults['editor.defaultFormatter'], 'spar-lang.vscode-spar');
  assert.equal(defaults['editor.semanticHighlighting.enabled'], true);
  assert.equal(defaults['editor.wordBasedSuggestions'], 'off');
  assert.equal(defaults['editor.parameterHints.enabled'], true);
  assert.equal(defaults['editor.suggest.snippetsPreventQuickSuggestions'], false);
  assert.equal(defaults['editor.quickSuggestions'].strings, 'on');
});

test('Spar formatter has a command and an editor-only shortcut', () => {
  assert.ok(manifest.contributes.commands.some((command) => command.command === 'spar.formatDocument'));
  const binding = manifest.contributes.keybindings.find((item) => item.command === 'spar.formatDocument');
  assert.equal(binding.key, 'shift+alt+f');
  assert.match(binding.when, /editorTextFocus/);
  assert.match(binding.when, /editorLangId == spar/);
  const source = fs.readFileSync(path.join(root, 'src', 'extension.ts'), 'utf8');
  assert.match(source, /registerCommand\('spar\.formatDocument'/);
  assert.match(source, /executeCommand\('editor\.action\.formatDocument'\)/);
});

test('the Run command appears as an editor title button for .spar files', () => {
  const run = manifest.contributes.commands.find((command) => command.command === 'spar.execFile');
  assert.equal(run.icon, '$(play)');
  const entry = manifest.contributes.menus['editor/title'].find((item) => item.command === 'spar.execFile');
  assert.match(entry.when, /resourceLangId == spar/);
});

test('snippets have unique prefixes and valid bodies', () => {
  const prefixes = new Set();
  for (const [name, snippet] of Object.entries(snippets)) {
    assert.ok(snippet.prefix && snippet.body, `${name} lacks prefix/body`);
    assert.ok(!prefixes.has(snippet.prefix), `duplicate prefix ${snippet.prefix}`);
    prefixes.add(snippet.prefix);
  }
  for (const prefix of ['sh', 'fn-shell', 'use-pkg', 'task']) {
    assert.ok(prefixes.has(prefix), `missing snippet prefix ${prefix}`);
  }
});

test('language configuration auto-closes ${ } and shell quotes', () => {
  const opens = languageConfiguration.autoClosingPairs.map((pair) => pair.open);
  assert.ok(opens.includes('${'));
  assert.ok(opens.includes("'"));
});

test('colors are applied per theme kind and can be switched off or reset', () => {
  const property = manifest.contributes.configuration.properties['spar.colors.mode'];
  assert.deepEqual(property.enum, ['auto', 'off']);
  assert.equal(property.default, 'auto');
  const commands = manifest.contributes.commands.map((command) => command.command);
  assert.ok(commands.includes('spar.applyColors'));
  assert.ok(commands.includes('spar.resetColors'));
  const source = fs.readFileSync(path.join(root, 'src', 'extension.ts'), 'utf8');
  assert.match(source, /registerColorSync\(context\)/);
});
