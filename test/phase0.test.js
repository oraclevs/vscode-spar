const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const grammar = JSON.parse(
  fs.readFileSync(path.join(root, 'syntaxes', 'spar.tmLanguage.json'), 'utf8'),
);
const languageConfiguration = JSON.parse(
  fs.readFileSync(path.join(root, 'language-configuration.json'), 'utf8'),
);
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('file environment attributes have directive and typed path scopes', async () => {
  const noEnv = await tokenize('#![no_env]');
  assert.equal(scopeOf(noEnv, 0, 'no_env'), 'keyword.other.directive.spar');
  const loadEnv = await tokenize('#![LoadEnv(path:".env.local")]');
  assert.equal(scopeOf(loadEnv, 0, 'LoadEnv'), 'keyword.other.directive.spar');
  assert.equal(scopeOf(loadEnv, 0, 'path'), 'variable.parameter.spar');
  assert.equal(scopeOf(loadEnv, 0, '.env.local'), 'string.quoted.double.spar');
});

test('Phase 0 scripting syntax is highlighted', () => {
  const keywords = grammar.repository.keywords.match;
  for (const word of ['mut', 'break', 'continue']) {
    assert.match(word, new RegExp(keywords));
  }
  assert.match('void', new RegExp(grammar.repository.types.match));
  const shebang = grammar.repository.shebang.match.replace('\\A', '^');
  assert.match('#!/usr/bin/env spar', new RegExp(shebang));
  assert.ok(grammar.repository.variable_declarations.patterns.length > 0);
  assert.ok(grammar.repository.assignment_targets.match);
  assert.ok(grammar.repository.iteration_bindings.patterns.length > 0);
});

test('package metadata receives structural scopes', () => {
  const metadata = grammar.repository.package_metadata.patterns;
  const combined = JSON.stringify(metadata);
  for (const word of [
    'Package', 'Dependencies', 'Overrides', 'Lock',
    'formatVersion', 'sourceKind', 'sourceLocation', 'packageId',
    'github', 'path', 'SparPackage', 'SparPackageLock',
  ]) {
    assert.match(combined, new RegExp(word));
  }
});

test('extension exposes execution command and both binary settings', () => {
  const commands = manifest.contributes.commands.map((command) => command.command);
  const extensionSource = fs.readFileSync(path.join(root, 'src', 'extension.ts'), 'utf8');
  assert.ok(commands.includes('spar.execFile'));
  assert.ok(!commands.includes('spar.emitJson'));
  assert.doesNotMatch(extensionSource, /registerCommand\(['"]spar\.emitJson['"]/);
  assert.ok(manifest.contributes.configuration.properties['spar.binaryPath']);
  assert.ok(manifest.contributes.configuration.properties['spar.serverPath']);
  assert.ok(manifest.contributes.configuration.properties['spar.stdlibRoot']);
  assert.equal(manifest.version, '0.6.14');
});

test('canonical struct, generics, list, and error syntax is highlighted', () => {
  const structDeclaration = grammar.repository.struct_declarations;
  assert.ok(structDeclaration, 'missing canonical struct declaration grammar');
  assert.match('struct Pair<T, V> {', new RegExp(structDeclaration.begin));

  const generic = grammar.repository.generic_parameter_lists.patterns.find(rule => rule.match.includes('(struct)'));
  assert.match('struct Pair<T, V> {', new RegExp(generic.match));
  assert.equal(grammar.repository.type_declarations.name, 'invalid.deprecated.spar');

  const keywords = new RegExp(grammar.repository.keywords.match);
  for (const word of ['struct', 'try', 'catch']) {
    assert.match(word, keywords);
  }

  const types = new RegExp(grammar.repository.types.match);
  for (const type of ['List', 'error', 'ShellResult']) {
    assert.match(type, types);
  }
});

test('canonical package structs receive package metadata scopes', () => {
  const metadata = grammar.repository.package_metadata.patterns;
  const canonicalDeclaration = new RegExp(metadata[0].match);
  for (const declaration of ['struct Package', 'struct Dependencies', 'struct Lock']) {
    assert.match(declaration, canonicalDeclaration);
  }
  assert.match('name =', new RegExp(metadata[3].match));
  assert.match('formatVersion =', new RegExp(metadata[3].match));
});

test('extension contributes canonical Spar snippets', () => {
  const contribution = manifest.contributes.snippets?.find((item) => item.language === 'spar');
  assert.ok(contribution, 'missing Spar snippets contribution');
  const snippets = JSON.parse(fs.readFileSync(path.join(root, contribution.path), 'utf8'));
  assert.equal(snippets['Struct value'].prefix, 'struct-value');
  assert.match(snippets['Struct value'].body.join('\n'), /var \$\{1:value\}: \$\{2:Name\} =/);
  assert.equal(snippets['Generic struct'].prefix, 'struct-generic');
  assert.equal(snippets['Try catch'].prefix, 'try-catch');
});

test('language configuration indents and folds Spar blocks', () => {
  assert.ok(languageConfiguration.indentationRules, 'missing indentation rules');
  assert.ok(languageConfiguration.folding, 'missing folding markers');
  assert.match('struct App {', new RegExp(languageConfiguration.indentationRules.increaseIndentPattern));
  assert.match('}', new RegExp(languageConfiguration.indentationRules.decreaseIndentPattern));
});
