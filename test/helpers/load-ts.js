// Loads a TypeScript module from src/ for node:test without a separate compile step.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const esbuild = require('esbuild');

function loadTs(relativePath) {
  const entry = path.join(__dirname, '..', '..', 'src', relativePath);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'spar-ts-')), 'module.cjs');
  esbuild.buildSync({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, external: ['vscode'], logLevel: 'silent' });
  return require(out);
}

module.exports = { loadTs };
