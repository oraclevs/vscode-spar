const assert = require('node:assert/strict');
const test = require('node:test');
const snippets = require('../snippets/spar.json');
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('current declarations, await, package imports, and modulo have distinct scopes', async () => {
  const lines = await tokenize([
    'const LIMIT: int = 5;',
    'async fn load() -> HttpResponse { return await get(url: "https://example.com"); };',
    'impl User { fn adult(self) -> bool { return true; }; };',
    'use pkg std::http::{get};',
    'var rem: int = 9 % 4;',
  ].join('\n'));
  assert.equal(scopeOf(lines, 0, 'const'), 'keyword.declaration.constant.spar');
  assert.equal(scopeOf(lines, 0, 'LIMIT'), 'variable.other.declaration.spar');
  assert.equal(scopeOf(lines, 1, 'await'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 2, 'impl'), 'keyword.declaration.spar');
  assert.equal(scopeOf(lines, 2, 'User'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 3, 'pkg'), 'keyword.control.import.spar');
  assert.equal(scopeOf(lines, 4, '%'), 'keyword.operator.arithmetic.spar');
});

test('const functions and constructor attributes keep declaration scopes', async () => {
  const lines = await tokenize([
    'export const fn square(value: int) -> int { return value * value; };',
    'impl Value { #[constructor] export const fn initialize(mut self, value: int) -> void { self.value = value; }; };',
  ].join('\n'));
  for (const line of [0, 1]) {
    assert.equal(scopeOf(lines, line, 'const'), 'keyword.declaration.constant.spar');
    assert.equal(scopeOf(lines, line, 'fn'), 'keyword.declaration.function.spar');
  }
  assert.equal(scopeOf(lines, 0, 'square'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 1, 'constructor'), 'entity.other.attribute-name.spar');
  assert.equal(scopeOf(lines, 1, 'initialize'), 'entity.name.function.spar');
});

test('snippets include V1 declarations and avoid removed syntax', () => {
  for (const name of ['Compile-time constant', 'Const function', 'Enum', 'Tuple binding', 'Async function', 'Named package import', 'Named local module import', 'Trait', 'Derived struct', 'Explicit output record']) {
    assert.ok(snippets[name], `${name} snippet missing`);
  }
  const bodies = Object.values(snippets).flatMap(snippet => snippet.body).join('\n');
  assert.doesNotMatch(bodies, /\bimport\b|\bstr\b|#\[emit\]/);
  assert.match(snippets['Derived struct'].body.join('\n'), /#\[derive\(/);
  assert.match(snippets['Explicit output record'].body.join('\n'), /var sparOutput: Record =/);
  assert.match(snippets['Const function'].body.join('\n'), /const fn/);
});

test('~ marks a shell statement and the command after it is scoped as a command', async () => {
  const lines = await tokenize([
    'fn f() -> ShellResult<int, string> {',
    '    ~ ls -la | grep foo;',
    '    ~ cd /tmp;',
    '    var cmd: int = 1;',
    '    return ok(value: 1);',
    '};',
  ].join('\n'));
  assert.equal(scopeOf(lines, 1, '~'), 'keyword.control.shell.spar');
  assert.equal(scopeOf(lines, 1, 'ls'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 1, '-la'), 'constant.other.option.shell.spar');
  assert.equal(scopeOf(lines, 1, 'grep'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 2, 'cd'), 'support.function.builtin.shell.spar');
  assert.equal(scopeOf(lines, 3, 'var'), 'keyword.declaration.variable.spar');
});

test('command and shell are ordinary identifiers; snippets use ShellResult', () => {
  const bodies = Object.values(snippets).flatMap(snippet => snippet.body).join('\n');
  assert.ok(snippets['Shell function'], 'ShellResult function snippet missing');
  assert.match(bodies, /ShellResult</);
  assert.doesNotMatch(bodies, /\bshell\s*(bash\s*)?\{/);
  assert.doesNotMatch(bodies, /\bcommand\b/);
});

test('typed parse snippet keeps the result and error types explicit', () => {
  const body = snippets['Parse value'].body.join('\n');
  assert.match(body, /Result<.*ParseError>/);
  assert.match(body, /\.parse<.*>\(\)/);
});

test('a bare ~ path is not a shell marker', async () => {
  const lines = await tokenize('var home: string = "~/x";');
  assert.notEqual(scopeOf(lines, 0, '~/x'), 'keyword.control.shell.spar');
});

test('refined core syntax has fallback scopes before semantic tokens arrive', async () => {
  const lines = await tokenize([
    'typeDef Code = string | int;',
    'var values: FixedList<int, 4> = [1, 2, 3, 4];',
    'var raw: Dynamic = 10_000;',
    'var mask: int = 0b1111_0000;',
    'var result: int = scope { 3 | double() };',
    'match result { _ => 1 }',
    'var parsed: Option<int> = raw as? int;',
  ].join('\n'));
  assert.equal(scopeOf(lines, 0, 'typeDef'), 'keyword.declaration.type.spar');
  assert.equal(scopeOf(lines, 0, 'Code'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 0, '|'), 'keyword.operator.pipe.spar');
  assert.equal(scopeOf(lines, 1, 'FixedList'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 2, 'Dynamic'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 2, '10_000'), 'constant.numeric.integer.spar');
  assert.equal(scopeOf(lines, 3, '0b1111_0000'), 'constant.numeric.integer.spar');
  assert.equal(scopeOf(lines, 4, 'scope'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 5, 'match'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 6, 'as?'), 'keyword.operator.cast.spar');
  assert.equal(scopeOf(lines, 6, 'Option'), 'support.type.builtin.spar');
});

test('const generic declarations and numeric arguments have fallback scopes', async () => {
  const lines = await tokenize([
    'fn count<const N: int>(values: FixedList<int, N>) -> int { return values.length(); };',
    'struct Bucket<const N: int> { values: FixedList<int, N>; };',
    'typeDef Row<const N: int> = FixedList<int, N>;',
    'var row: Row<2> = Bucket<2>(values: [1, 2]);',
    'var size: int = count<2>(values: row);',
  ].join('\n'));
  for (const line of [0, 1, 2]) {
    assert.equal(scopeOf(lines, line, 'const'), 'keyword.declaration.constant.spar');
    assert.equal(scopeOf(lines, line, 'N'), 'variable.parameter.spar');
    assert.equal(scopeOf(lines, line, 'int'), 'support.type.builtin.spar');
  }
  assert.equal(scopeOf(lines, 3, '2'), 'constant.numeric.integer.spar');
  assert.equal(scopeOf(lines, 4, 'count'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 4, '2'), 'constant.numeric.integer.spar');
});

test('const generic declaration snippets use the supported syntax', () => {
  for (const name of ['Const generic function', 'Const generic struct', 'Const generic type alias']) {
    assert.match(snippets[name].body.join('\n'), /<const \$\{\d+:N\}: int>/);
  }
});
