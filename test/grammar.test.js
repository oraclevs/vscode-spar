const assert = require('node:assert/strict');
const test = require('node:test');
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('native shell statements separate commands, flags, arguments and operators', async () => {
  const lines = await tokenize([
    '__shell {',
    '    ls -la | grep foo > out.txt 2>&1;',
    '    FOO=bar make -j 4 all;',
    '    cd /tmp;',
    '}',
  ].join('\n'));
  assert.equal(scopeOf(lines, 1, 'ls'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 1, '-la'), 'constant.other.option.shell.spar');
  assert.equal(scopeOf(lines, 1, '|'), 'keyword.operator.shell.spar');
  assert.equal(scopeOf(lines, 1, 'grep'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 1, 'foo'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 1, '>'), 'keyword.operator.redirect.shell.spar');
  assert.equal(scopeOf(lines, 1, '2>&1'), 'keyword.operator.redirect.shell.spar');
  assert.equal(scopeOf(lines, 2, 'FOO'), 'variable.other.environment.shell.spar');
  assert.equal(scopeOf(lines, 2, 'make'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 3, 'cd'), 'support.function.builtin.shell.spar');
});

test('key=value arguments are arguments, not environment assignments', async () => {
  const lines = await tokenize('__shell {\n    ffprobe -of default=noprint_wrappers=1 format=duration;\n}');
  assert.equal(scopeOf(lines, 1, 'default=noprint_wrappers=1'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 1, 'format=duration'), 'string.unquoted.argument.shell.spar');
});

test('Spar statements inside shell blocks stay Spar, not shell arguments', async () => {
  const lines = await tokenize([
    '__shell {',
    '    var n: int = 2;',
    '    n = n + 1;',
    '    println(n);',
    '    if n > 1 {',
    '        echo "big ${n}";',
    '    } else {',
    '        pwd;',
    '    }',
    '}',
  ].join('\n'));
  assert.equal(scopeOf(lines, 1, 'var'), 'keyword.declaration.variable.spar');
  assert.equal(scopeOf(lines, 1, 'int'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 2, 'n'), 'variable.other.assignment.spar');
  assert.equal(scopeOf(lines, 3, 'println'), 'support.function.builtin.spar');
  assert.equal(scopeOf(lines, 4, 'if'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 5, 'echo'), 'support.function.builtin.shell.spar');
  assert.equal(scopeOf(lines, 6, 'else'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 7, 'pwd'), 'support.function.builtin.shell.spar');
});

test('${} interpolation inside shell strings is a Spar expression', async () => {
  const lines = await tokenize('__shell {\n    echo "Compressing ${input}";\n}');
  assert.equal(scopeOf(lines, 1, '${'), 'punctuation.definition.template-expression.begin.spar');
  assert.equal(scopeOf(lines, 1, 'input'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 1, '}'), 'punctuation.definition.template-expression.end.spar');
});

test('$( ) substitution highlights its own command, flags and interpolation', async () => {
  const lines = await tokenize('var d: str = $(ffprobe -v error "${input}");');
  assert.equal(scopeOf(lines, 0, 'ffprobe'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 0, '-v'), 'constant.other.option.shell.spar');
  assert.equal(scopeOf(lines, 0, 'error'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 0, 'input'), 'variable.other.spar');
});

test('backslash continues a command onto the next line', async () => {
  const lines = await tokenize('__shell {\n    cat a.log \\\n        b.log | wc -l;\n}');
  assert.equal(scopeOf(lines, 2, 'b.log'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 2, 'wc'), 'entity.name.function.command.shell.spar');
});

test('foreign shells hand their body to source.shell', async () => {
  const lines = await tokenize('var b: __shell = __shell bash {\n    echo $HOME | wc -l\n};');
  assert.equal(scopeOf(lines, 0, 'bash'), 'constant.language.shell-name.spar');
  const body = lines[1][0].scopes;
  assert.ok(body.includes('source.shell'), `body scopes were ${body.join(' ')}`);
});

test('built-in and user types get different scopes, including generic arguments', async () => {
  const lines = await tokenize([
    'fn run(x: int, tag: str = "a") -> __shell { return __shell { pwd }; };',
    'var xs: List<Thing> = [];',
    'var m: Map<str, Pair<Thing, int>> = f(a: gv, b: Devices::Android);',
  ].join('\n'));
  assert.equal(scopeOf(lines, 0, 'str'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 1, 'List'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 1, 'Thing'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 2, 'Map'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 2, 'Pair'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 2, 'gv'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 2, 'Devices'), 'entity.name.namespace.spar');
});

test('type parameters are their own scope; conversion calls are built-in functions', async () => {
  const lines = await tokenize('fn identity<T>(value: T) -> T { return int(value); };');
  assert.equal(scopeOf(lines, 0, 'T'), 'entity.name.type.parameter.spar');
  assert.equal(scopeOf(lines, 0, 'int'), 'support.function.builtin.spar');
});

test('declaration keywords and control keywords have different scopes', async () => {
  const lines = await tokenize('export var a: int = 1;\nfn f() -> int { if a > 0 { return 1; } return 0; };');
  assert.equal(scopeOf(lines, 0, 'export'), 'keyword.declaration.spar');
  assert.equal(scopeOf(lines, 0, 'var'), 'keyword.declaration.variable.spar');
  assert.equal(scopeOf(lines, 1, 'fn'), 'keyword.declaration.function.spar');
  assert.equal(scopeOf(lines, 1, 'if'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 1, 'return'), 'keyword.control.spar');
});

test('a parameter named like package metadata is still a parameter', async () => {
  const lines = await tokenize('fn greet(name: str, version: int) -> str { return name; };');
  assert.equal(scopeOf(lines, 0, 'name'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 0, 'version'), 'variable.other.spar');
});

test('task names take no brackets and are scoped as task names', async () => {
  const lines = await tokenize('task Build(release: bool) {\n    run { echo hi; };\n};');
  assert.equal(scopeOf(lines, 0, 'task'), 'keyword.declaration.task.spar');
  assert.equal(scopeOf(lines, 0, 'Build'), 'entity.name.namespace.task.spar');
});

test('run headers scope the shell and OS words', async () => {
  const lines = await tokenize([
    'task B {',
    '    run bash windows {',
    '        dir',
    '};',
    '    run spar linux { echo hi; };',
    '    run macos { echo hi; };',
    '};',
  ].join('\n'));
  assert.equal(scopeOf(lines, 1, 'run'), 'keyword.control.run.spar');
  assert.equal(scopeOf(lines, 1, 'bash'), 'constant.language.shell.spar');
  assert.equal(scopeOf(lines, 1, 'windows'), 'constant.language.os.spar');
  assert.equal(scopeOf(lines, 4, 'spar'), 'constant.language.shell.spar');
  assert.equal(scopeOf(lines, 4, 'linux'), 'constant.language.os.spar');
  assert.equal(scopeOf(lines, 5, 'macos'), 'constant.language.os.spar');
});

test('run bash bodies are embedded shell; bare and spar run bodies are native Spar shell', async () => {
  const lines = await tokenize([
    'task B {',
    '    run bash {',
    '        ls -la ${dir}',
    '};',
    '    run {',
    '        ls -la ${dir};',
    '    };',
    '};',
  ].join('\n'));
  const scopesOf = (line, text) => lines[line].find((t) => t.text === text).scopes;
  assert.ok(lines[2].some((t) => t.scopes.includes('source.shell')), 'bash body is handed to source.shell');
  assert.ok(!scopesOf(5, 'ls').includes('source.shell'), 'native body must not be source.shell');
  assert.equal(scopeOf(lines, 5, 'ls'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 5, '-la'), 'constant.other.option.shell.spar');
});

test('the removed shell task field is no longer scoped as task metadata', async () => {
  const lines = await tokenize('task B {\n    description: "x";\n    shell: ["sh"];\n    run { true; };\n};');
  assert.equal(scopeOf(lines, 1, 'description'), 'support.type.property-name.task.spar');
  assert.notEqual(scopeOf(lines, 2, 'shell'), 'support.type.property-name.task.spar');
});

test('attributes and schema declarations are highlighted', async () => {
  const lines = await tokenize('#[emit]\nstruct Server { port: int = 1; };\nschema Server {\n    port: int;\n};');
  assert.equal(scopeOf(lines, 0, 'emit'), 'entity.other.attribute-name.spar');
  assert.equal(scopeOf(lines, 2, 'schema'), 'keyword.declaration.type.spar');
});

test('generic method calls highlight the method and type argument', async () => {
  const lines = await tokenize('response.json<Record>();');
  assert.equal(scopeOf(lines, 0, 'json'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 0, 'Record'), 'entity.name.type.spar');
});
