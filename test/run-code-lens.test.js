const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const cp = require('node:child_process');
const esbuild = require('esbuild');

test('Run lens URI executes its document even when another editor is active', async () => {
  const commands = new Map();
  const errors = [];
  const executions = [];
  const opened = [];
  const parseUri = (value) => {
    const url = new URL(value);
    return { scheme: url.protocol.slice(0, -1), fsPath: decodeURIComponent(url.pathname) };
  };
  let saves = 0;
  let activeSaves = 0;
  let activeSaveSucceeds = true;
  const lensDocument = {
    uri: parseUri('file:///workspace/lens.spar'),
    languageId: 'spar',
    isDirty: true,
    save: async () => { saves++; return true; },
  };
  const activeDocument = {
    uri: parseUri('file:///workspace/active.spar'),
    languageId: 'spar',
    isDirty: true,
    save: async () => { activeSaves++; return activeSaveSucceeds; },
  };
  const channel = { show() {}, appendLine() {} };
  const vscode = {
    Uri: { parse: parseUri },
    commands: { registerCommand: (name, handler) => { commands.set(name, handler); return { dispose() {} }; } },
    window: {
      activeTextEditor: { document: activeDocument },
      createOutputChannel: () => channel,
      showErrorMessage: (message) => errors.push(message),
    },
    workspace: {
      openTextDocument: async (uri) => { opened.push(uri.fsPath); return lensDocument; },
      getConfiguration: () => ({ get: (key) => ({ binaryPath: '/opt/spar', stdlibRoot: '/opt/std' })[key] }),
    },
  };
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'spar-lens-test-'));
  const bundle = path.join(temporary, 'extension.cjs');
  const originalLoad = Module._load;
  const originalExecFile = cp.execFile;
  try {
    esbuild.buildSync({
      entryPoints: [path.join(__dirname, '..', 'src', 'extension.ts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      outfile: bundle,
      external: ['vscode', 'vscode-languageclient/node'],
      logLevel: 'silent',
    });
    Module._load = function(name, ...args) {
      if (name === 'vscode') return vscode;
      if (name === 'vscode-languageclient/node') return {};
      return originalLoad.call(this, name, ...args);
    };
    cp.execFile = (binary, args, options, callback) => {
      executions.push({ binary, args, stdlibRoot: options.env.SPAR_STDLIB_ROOT });
      callback(null, '', '');
    };
    const { registerCommands } = require(bundle);
    registerCommands({ subscriptions: [] });
    const run = commands.get('spar.execFile');
    assert.equal(typeof run, 'function');

    await run('file:///workspace/lens.spar');
    assert.deepEqual(opened, ['/workspace/lens.spar']);
    assert.equal(saves, 1, 'dirty lens document is saved before CLI reads it');
    assert.deepEqual(executions[0], { binary: '/opt/spar', args: ['exec', '/workspace/lens.spar'], stdlibRoot: '/opt/std' });

    await run();
    assert.deepEqual(executions[1], { binary: '/opt/spar', args: ['exec', '/workspace/active.spar'], stdlibRoot: '/opt/std' });

    await run(lensDocument.uri);
    assert.deepEqual(executions[2], { binary: '/opt/spar', args: ['exec', '/workspace/lens.spar'], stdlibRoot: '/opt/std' });

    await run('untitled:unsaved.spar');
    assert.equal(executions.length, 3);
    assert.match(errors.at(-1), /Save the \.spar file/);

    const check = commands.get('spar.checkFile');
    await check();
    assert.equal(activeSaves, 2, 'dirty active document is saved before either CLI command reads it');
    assert.deepEqual(executions[3], { binary: '/opt/spar', args: ['check', '/workspace/active.spar'], stdlibRoot: '/opt/std' });

    activeSaveSucceeds = false;
    await check();
    assert.equal(executions.length, 4, 'check does not read an older disk version after a failed save');
    assert.match(errors.at(-1), /Save the \.spar file before checking/);
  } finally {
    Module._load = originalLoad;
    cp.execFile = originalExecFile;
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
