const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const grammar = JSON.parse(fs.readFileSync(path.join(root, 'syntaxes', 'spar.tmLanguage.json'), 'utf8'));
const snippets = JSON.parse(fs.readFileSync(path.join(root, 'snippets', 'spar.json'), 'utf8'));
const extensionSource = fs.readFileSync(path.join(root, 'src', 'extension.ts'), 'utf8');

const shellTokenTypes = [
  'shellCommand',
  'shellBuiltin',
  'shellArgument',
  'shellFlag',
  'shellOperator',
  'shellRedirect',
  'shellEnvironment',
  'shellInterpolation',
];

function semanticTypeIds() {
  return new Set((manifest.contributes.semanticTokenTypes || []).map((item) => item.id));
}

function semanticModifierIds() {
  return new Set((manifest.contributes.semanticTokenModifiers || []).map((item) => item.id));
}

test('extension declares the intelligence-core shell semantic token contract', () => {
  const types = semanticTypeIds();
  for (const id of shellTokenTypes) {
    assert.ok(types.has(id), `missing semantic token type ${id}`);
  }

  const modifiers = semanticModifierIds();
  for (const id of ['resolved', 'unresolved', 'defaultLibrary']) {
    assert.ok(modifiers.has(id), `missing semantic token modifier ${id}`);
  }

  const scopes = JSON.stringify(manifest.contributes.semanticTokenScopes || []);
  for (const id of shellTokenTypes) {
    assert.match(scopes, new RegExp(id), `missing semantic scope mapping for ${id}`);
  }
  assert.match(scopes, /shellCommand\.resolved/);
  assert.match(scopes, /shellCommand\.unresolved/);
});

test('native shell and foreign bash blocks have distinct TextMate grammars', () => {
  assert.ok(grammar.repository.native_shell_block, 'missing native shell block grammar');
  assert.ok(grammar.repository.foreign_bash_shell_block, 'missing shell bash embedded grammar');
  assert.ok(grammar.repository.native_shell_command, 'missing native shell command grammar');
  assert.ok(grammar.repository.native_shell_flag, 'missing native shell flag grammar');
  assert.ok(grammar.repository.native_shell_environment, 'missing native shell env grammar');
  assert.ok(grammar.repository.native_shell_interpolation, 'missing native shell interpolation grammar');

  const grammarContribution = manifest.contributes.grammars.find((item) => item.language === 'spar');
  assert.ok(grammarContribution.embeddedLanguages, 'missing embeddedLanguages mapping');
  assert.equal(
    grammarContribution.embeddedLanguages['meta.embedded.block.shell.bash.spar'],
    'shellscript',
  );
});

test('extension exposes language-server lifecycle and diagnostics commands', () => {
  const commands = new Set(manifest.contributes.commands.map((command) => command.command));
  for (const command of [
    'spar.restartLanguageServer',
    'spar.showLanguageServerVersion',
    'spar.showLanguageServerOutput',
  ]) {
    assert.ok(commands.has(command), `missing command ${command}`);
  }

  assert.match(extensionSource, /restartLanguageServer/);
  assert.match(extensionSource, /--version/);
  assert.match(extensionSource, /showLanguageServerOutput/);
});

test('snippets cover current scripting, imports, startup hook, and shell functions', () => {
  for (const name of [
    'Function',
    'Shell function',
    'Startup hook',
    'Selective import',
    'Type import',
    'Package import',
  ]) {
    assert.ok(snippets[name], `missing snippet ${name}`);
  }

  assert.match(snippets['Startup hook'].body.join('\n'), /function startup\(\) -> shell/);
  assert.match(snippets['Shell function'].body.join('\n'), /return shell \{/);
  assert.match(snippets['Selective import'].body.join('\n'), /import \{/);
  assert.match(snippets['Type import'].body.join('\n'), /import type \{/);
});

test('marketplace package version advances for the intelligence client milestone', () => {
  assert.equal(manifest.version, '0.6.0');
});

test('language client uses a LogOutputChannel compatible with vscode-languageclient 9', () => {
  assert.match(extensionSource, /vscode\.LogOutputChannel/);
  assert.match(extensionSource, /createOutputChannel\('Spar Language Server',\s*\{\s*log:\s*true\s*\}\)/);
});

test('native shell fallback scopes classify commands, builtins, flags, env and interpolation', () => {
  assert.match('shell {', new RegExp(grammar.repository.native_shell_block.begin));
  assert.doesNotMatch('shell bash {', new RegExp(grammar.repository.native_shell_block.begin));
  assert.match('shell bash {', new RegExp(grammar.repository.foreign_bash_shell_block.begin));

  assert.match('ffmpeg -i video.mp4;', new RegExp(grammar.repository.native_shell_command.match));
  assert.match('cd ~/Projects;', new RegExp(grammar.repository.native_shell_builtin.match));
  assert.match('-c:v', new RegExp(grammar.repository.native_shell_flag.match));
  assert.match('RUST_LOG=debug', new RegExp(grammar.repository.native_shell_environment.match));
  assert.match('${input}', new RegExp(grammar.repository.native_shell_interpolation.begin));
});

test('all static marketplace and language assets referenced by the manifest exist', () => {
  const referenced = [manifest.icon];
  for (const language of manifest.contributes.languages || []) {
    referenced.push(language.configuration, language.icon?.light, language.icon?.dark);
  }
  for (const grammar of manifest.contributes.grammars || []) referenced.push(grammar.path);
  for (const snippet of manifest.contributes.snippets || []) referenced.push(snippet.path);

  for (const relative of referenced.filter(Boolean)) {
    const normalized = relative.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(root, normalized)), `missing manifest asset ${relative}`);
  }
});

test('startup probes spar-ls version and detects stale intelligence-core servers', () => {
  assert.match(extensionSource, /probeLanguageServerVersion/);
  assert.match(extensionSource, /checkServerCompatibility/);
  assert.doesNotMatch(extensionSource, /intelligence-core-v1/);
});
