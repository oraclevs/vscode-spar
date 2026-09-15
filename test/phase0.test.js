const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const grammar = JSON.parse(
  fs.readFileSync(path.join(root, 'syntaxes', 'spar.tmLanguage.json'), 'utf8'),
);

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
  assert.ok(commands.includes('spar.execFile'));
  assert.ok(manifest.contributes.configuration.properties['spar.binaryPath']);
  assert.ok(manifest.contributes.configuration.properties['spar.serverPath']);
  assert.equal(manifest.version, '0.3.1');
});
