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

test('snippets include the implemented declarations and avoid pending syntax', () => {
  for (const name of ['Compile-time constant', 'Enum', 'Tuple binding', 'Async function', 'Named package import', 'Named local module import']) {
    assert.ok(snippets[name], `${name} snippet missing`);
  }
  const bodies = Object.values(snippets).flatMap(snippet => snippet.body).join('\n');
  assert.doesNotMatch(bodies, /\b(match|defer|trait)\s*\{/);
  assert.doesNotMatch(bodies, /\bimport\b|\bstr\b/);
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

test('a bare ~ path is not a shell marker', async () => {
  const lines = await tokenize('var home: string = "~/x";');
  assert.notEqual(scopeOf(lines, 0, '~/x'), 'keyword.control.shell.spar');
});
