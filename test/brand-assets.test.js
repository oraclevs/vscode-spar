const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

// The Spar file/marketplace icons are the project's own brand. They came from the
// original vscode-spar tree and must not be replaced by another tree's copies.
const expected = {
  'icons/spar-file.svg': 'f6df5f2577e0998c88b412ae839b71804d25d6c30a0abfcab1a7527945533b0c',
  'icons/spar-marketplace.png': 'ebfd12fb18c7366e86b0813ba9118293a660725163091a1e42b38e919061753a',
};

test('brand icons are the project originals', () => {
  for (const [file, hash] of Object.entries(expected)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', file))).digest('hex');
    assert.equal(actual, hash, `${file} changed; restore the original brand asset`);
  }
});
