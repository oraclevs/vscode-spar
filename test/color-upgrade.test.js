const assert = require('node:assert/strict');
const test = require('node:test');
const Module = require('node:module');
const { loadTs } = require('./helpers/load-ts');

test('an extension palette update reapplies on the same theme without repeated writes', async () => {
  const state = new Map([['spar.colors.appliedKind', 'dark']]);
  const writes = [];
  const editor = { inspect: () => ({ globalValue: undefined }), update: async (...args) => writes.push(args) };
  const vscode = {
    window: { activeColorTheme: { kind: 2 } },
    workspace: { getConfiguration: (name) => name === 'spar' ? { get: () => 'auto' } : editor },
    ConfigurationTarget: { Global: 1 },
  };
  const originalLoad = Module._load;
  let applySparColors;
  try {
    Module._load = function(name, ...args) { return name === 'vscode' ? vscode : originalLoad.call(this, name, ...args); };
    ({ applySparColors } = loadTs('colorApply.ts'));
  } finally { Module._load = originalLoad; }
  const context = { globalState: { get: (key) => state.get(key), update: async (key, value) => state.set(key, value) } };
  await applySparColors(context);
  assert.equal(writes.length, 2, 'the upgraded palette must reach editor settings');
  assert.ok(writes[0][1].rules['variable:spar']);
  await applySparColors(context);
  assert.equal(writes.length, 2, 'unchanged palette should not rewrite settings');
});
