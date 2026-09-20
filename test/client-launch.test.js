const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'extension.ts'), 'utf8');

test('the client does not pass --stdio itself (TransportKind.stdio appends it)', () => {
  assert.ok(!/args:\s*\[\s*['"]--stdio['"]/.test(source), 'extension.ts must not pass --stdio in args');
  assert.ok(source.includes('TransportKind.stdio'));
});

test('the compatibility check comes from serverVersion.ts, not hardcoded strings', () => {
  assert.ok(source.includes("from './serverVersion'"));
  assert.ok(!source.includes("REQUIRED_SERVER_VERSION = 'spar-ls 0.4.0'"));
  assert.ok(!/Spar 0\.5\.0 expects/.test(source));
});
