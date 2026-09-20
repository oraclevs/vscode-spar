const fs = require('node:fs');
const path = require('node:path');
const vsctm = require('vscode-textmate');
const onig = require('vscode-oniguruma');

const root = path.join(__dirname, '..', '..');
const GRAMMAR_PATH = process.env.GRAMMAR || path.join(root, 'syntaxes', 'spar.tmLanguage.json');

// Stand-in for VS Code's bundled shellscript grammar: lets tests assert that
// `shell bash { }` bodies are handed to source.shell without shipping a copy.
const SHELL_STUB = JSON.stringify({
  scopeName: 'source.shell',
  patterns: [{ name: 'meta.stub.shell', match: '.+' }],
});

let grammarPromise;
function loadGrammar() {
  if (!grammarPromise) {
    const wasm = fs.readFileSync(require.resolve('vscode-oniguruma/release/onig.wasm')).buffer;
    const onigLib = onig.loadWASM(wasm).then(() => ({
      createOnigScanner: (patterns) => new onig.OnigScanner(patterns),
      createOnigString: (text) => new onig.OnigString(text),
    }));
    const registry = new vsctm.Registry({
      onigLib,
      loadGrammar: async (scope) => {
        if (scope === 'source.spar') {
          return vsctm.parseRawGrammar(fs.readFileSync(GRAMMAR_PATH, 'utf8'), GRAMMAR_PATH);
        }
        if (scope === 'source.shell') return vsctm.parseRawGrammar(SHELL_STUB, 'shell.json');
        return null;
      },
    });
    grammarPromise = registry.loadGrammar('source.spar');
  }
  return grammarPromise;
}

/** Tokenize `source`; returns one array of { text, scopes } per line (whitespace-only tokens dropped). */
async function tokenize(source) {
  const grammar = await loadGrammar();
  let stack = vsctm.INITIAL;
  return source.split('\n').map((line) => {
    const result = grammar.tokenizeLine(line, stack);
    stack = result.ruleStack;
    return result.tokens
      .map((token) => ({ text: line.slice(token.startIndex, token.endIndex), scopes: token.scopes.slice(1) }))
      .filter((token) => token.text.trim() !== '');
  });
}

/** The innermost scope of the first token on `lines[index]` whose text equals `text`. */
function scopeOf(lines, index, text) {
  const token = lines[index].find((candidate) => candidate.text === text);
  if (!token) throw new Error(`no token ${JSON.stringify(text)} on line ${index}: ${lines[index].map((t) => t.text).join('|')}`);
  return token.scopes[token.scopes.length - 1];
}

module.exports = { tokenize, scopeOf };
