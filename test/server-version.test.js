const assert = require('node:assert/strict');
const test = require('node:test');
const { loadTs } = require('./helpers/load-ts');

const { parseServerVersion, checkServerCompatibility, REQUIRED_SERVER } = loadTs('serverVersion.ts');

test('parses the version line printed by spar-ls', () => {
  assert.deepEqual(parseServerVersion('spar-ls 0.6.3 (intelligence-core-v2)'), {
    major: 0, minor: 6, patch: 3, build: 'intelligence-core-v2',
  });
  assert.equal(parseServerVersion('nonsense'), undefined);
  assert.equal(parseServerVersion('spar-ls 1.2.3').build, undefined);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4-beta.1 (intelligence-core-v6)')).ok, true);
});

test('current server is compatible; older or untagged builds are not', () => {
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4 (intelligence-core-v6)')).ok, true);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4 (intelligence-core-v5)')).ok, false);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4 (intelligence-core-v4)')).ok, false);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4 (intelligence-core-v3)')).ok, false);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.4 (intelligence-core-v2)')).ok, false);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.5 (intelligence-core-v6)')).ok, true);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.6.3 (intelligence-core-v2)')).ok, false, 'this extension needs 0.6.4');
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.4.0 (intelligence-core-v1)')).ok, false);
  assert.equal(checkServerCompatibility(parseServerVersion('spar-ls 0.5.0')).ok, false);
  assert.equal(checkServerCompatibility(undefined).ok, false);
  assert.equal(REQUIRED_SERVER.build, 'intelligence-core-v6');
});
