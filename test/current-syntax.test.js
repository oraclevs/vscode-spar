const assert = require('node:assert/strict');
const test = require('node:test');
const snippets = require('../snippets/spar.json');
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('current declarations, await, package imports, and modulo have distinct scopes', async () => {
  const lines = await tokenize([
    'const LIMIT: int = 5;',
    'async fn load() -> HttpResponse { return await get(url: "https://example.com"); };',
    'impl User { fn adult(self) -> bool { return true; }; };',
    'import pkg { get } from "std/http";',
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
  for (const name of ['Compile-time constant', 'Enum', 'Tuple binding', 'Async function', 'Named package import', 'Named native import']) {
    assert.ok(snippets[name], `${name} snippet missing`);
  }
  const bodies = Object.values(snippets).flatMap(snippet => snippet.body).join('\n');
  assert.doesNotMatch(bodies, /\b(match|defer|trait)\s*\{/);
});
