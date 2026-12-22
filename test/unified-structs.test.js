const assert = require('node:assert/strict');
const test = require('node:test');
const snippets = require('../snippets/spar.json');
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('snippets generate current declaration syntax', () => {
  const bodies = Object.values(snippets).flatMap(snippet => snippet.body).join('\n');
  assert.doesNotMatch(bodies, /\bfunction\s|(?:^|\n)\s*type\s/);
  assert.match(bodies, /\buse mod\s/);
  assert.doesNotMatch(bodies, /struct \$\{[^}]+\}: /);
  assert.match(bodies, /struct \$\{[^}]+\}</);
});

test('generic structs and required fields retain type scopes', async () => {
  const lines = await tokenize('struct Box<T> {\n    value: T;\n    label: string = "";\n};\nvar box: Box<int> = Box<int>(value: 1);');
  assert.equal(scopeOf(lines, 2, 'string'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 4, 'int'), 'support.type.builtin.spar');
  assert.ok(lines[0].some(token => token.text.includes('Box') && token.scopes.some(scope => scope.startsWith('entity.name.type'))));
});

test('fieldless structs end at semicolon and Self uses type scope', async () => {
  const lines = await tokenize([
    'struct Marker;',
    'struct Generic<T>;',
    'fn after() -> void {};',
    'impl Marker { fn make() -> Self { return Self(); }; };',
    'impl Marker { fn factory() -> Self { return Self::make(); }; };',
  ].join('\n'));
  assert.equal(scopeOf(lines, 0, 'Marker'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 1, 'T'), 'entity.name.type.parameter.spar');
  assert.ok(!lines[2].some(token => token.scopes.includes('meta.declaration.struct.spar')));
  assert.deepEqual(lines[3].filter(token => token.text === 'Self').map(token => token.scopes.at(-1)), [
    'entity.name.type.spar', 'entity.name.type.spar',
  ]);
  assert.equal(scopeOf(lines, 4, 'Self'), 'entity.name.type.spar');
});

test('closure type annotations stop at the bar and strings keep their scope', async () => {
  const lines = await tokenize('values.map(transform: |value: ValidationIssue| "rejected:${value.eventId}=${value.reason}");');
  assert.equal(scopeOf(lines, 0, 'ValidationIssue'), 'entity.name.type.spar');
  assert.ok(lines[0].some(token => token.text.includes('rejected:') && token.scopes.includes('string.quoted.double.spar')));
  assert.equal(scopeOf(lines, 0, 'eventId'), 'variable.other.property.spar');
});

test('wrapped calls retain labels, methods, properties, and nested interpolation', async () => {
  const lines = await tokenize('lines.append(\n    value: "account:${key}=${value.accounts.get(key: key).unwrap()}",\n);');
  assert.equal(scopeOf(lines, 0, 'append'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 1, 'accounts'), 'variable.other.property.spar');
  assert.equal(scopeOf(lines, 1, 'get'), 'entity.name.function.spar');
});

test('constructor arguments do not swallow string quotes or struct boundaries', async () => {
  const lines = await tokenize('struct Config {\n prompt: Prompt = Prompt(slot: some(value: Slot(text: "{duration}", color: some(value: "yellow"))));\n next: string = "after";\n};');
  for (const [line, text] of [[1, '{duration}'], [1, 'yellow'], [2, 'after']]) {
    assert.ok(lines[line].some(token => token.text.includes(text) && token.scopes.includes('string.quoted.double.spar')), `${text} must remain string content`);
  }
  assert.ok(!lines[3].some(token => token.scopes.includes('string.quoted.double.spar')));
});
