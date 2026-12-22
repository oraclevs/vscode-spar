const assert = require('node:assert/strict');
const test = require('node:test');
const { tokenize, scopeOf } = require('./helpers/tokenize');

test('native shell statements separate commands, flags, arguments and operators', async () => {
  const lines = await tokenize([
    'task B {',
    '    run {',
    '    ls -la | grep foo > out.txt 2>&1;',
    '    FOO=bar make -j 4 all;',
    '    cd /tmp;',
    '    };',
    '};',
  ].join('\n'));
  assert.equal(scopeOf(lines, 2, 'ls'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 2, '-la'), 'constant.other.option.shell.spar');
  assert.equal(scopeOf(lines, 2, '|'), 'keyword.operator.shell.spar');
  assert.equal(scopeOf(lines, 2, 'grep'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 2, 'foo'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 2, '>'), 'keyword.operator.redirect.shell.spar');
  assert.equal(scopeOf(lines, 2, '2>&1'), 'keyword.operator.redirect.shell.spar');
  assert.equal(scopeOf(lines, 3, 'FOO'), 'variable.other.environment.shell.spar');
  assert.equal(scopeOf(lines, 3, 'make'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 4, 'cd'), 'support.function.builtin.shell.spar');
});

test('key=value arguments are arguments, not environment assignments', async () => {
  const lines = await tokenize('task B {\n    run {\n    ffprobe -of default=noprint_wrappers=1 format=duration;\n    };\n};');
  assert.equal(scopeOf(lines, 2, 'default=noprint_wrappers=1'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 2, 'format=duration'), 'string.unquoted.argument.shell.spar');
});

test('Spar statements inside shell blocks stay Spar, not shell arguments', async () => {
  const lines = await tokenize([
    'task B {',
    '    run {',
    '    var n: int = 2;',
    '    n = n + 1;',
    '    println(n);',
    '    if n > 1 {',
    '        echo "big ${n}";',
    '    } else {',
    '        pwd;',
    '    }',
    '    };',
    '};',
  ].join('\n'));
  assert.equal(scopeOf(lines, 2, 'var'), 'keyword.declaration.variable.spar');
  assert.equal(scopeOf(lines, 2, 'int'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 3, 'n'), 'variable.other.assignment.spar');
  assert.equal(scopeOf(lines, 4, 'println'), 'support.function.builtin.spar');
  assert.equal(scopeOf(lines, 5, 'if'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 6, 'echo'), 'support.function.builtin.shell.spar');
  assert.equal(scopeOf(lines, 7, 'else'), 'keyword.control.spar');
  assert.equal(scopeOf(lines, 8, 'pwd'), 'support.function.builtin.shell.spar');
});

test('${} interpolation inside shell strings is a Spar expression', async () => {
  const lines = await tokenize('task B {\n    run {\n    echo "Compressing ${input}";\n    };\n};');
  assert.equal(scopeOf(lines, 2, '${'), 'punctuation.definition.template-expression.begin.spar');
  assert.equal(scopeOf(lines, 2, 'input'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 2, '}'), 'punctuation.definition.template-expression.end.spar');
});

test('$( ) substitution highlights its own command, flags and interpolation', async () => {
  const lines = await tokenize('var d: string = $(ffprobe -v error "${input}");');
  assert.equal(scopeOf(lines, 0, 'ffprobe'), 'entity.name.function.command.shell.spar');
  assert.equal(scopeOf(lines, 0, '-v'), 'constant.other.option.shell.spar');
  assert.equal(scopeOf(lines, 0, 'error'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 0, 'input'), 'variable.other.spar');
});

test('backslash continues a command onto the next line', async () => {
  const lines = await tokenize('task B {\n    run {\n    cat a.log \\\n        b.log | wc -l;\n    };\n};');
  assert.equal(scopeOf(lines, 3, 'b.log'), 'string.unquoted.argument.shell.spar');
  assert.equal(scopeOf(lines, 3, 'wc'), 'entity.name.function.command.shell.spar');
});

test('built-in and user types get different scopes, including generic arguments', async () => {
  const lines = await tokenize([
    'fn run(x: int, tag: string = "a") -> ShellResult<int, string> { ~ pwd; return ok(value: 0); };',
    'var xs: List<Thing> = [];',
    'var m: Map<string, Pair<Thing, int>> = f(a: gv, b: Devices::Android);',
  ].join('\n'));
  assert.equal(scopeOf(lines, 0, 'string'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 1, 'List'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 1, 'Thing'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 2, 'Map'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 2, 'Pair'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 2, 'gv'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 2, 'Devices'), 'entity.name.type.enum.spar');
  assert.equal(scopeOf(lines, 2, 'Android'), 'constant.other.enum.spar');
});

test('enum variants are colored before semantic tokens arrive', async () => {
  const lines = await tokenize('pastePolicy: PastePolicy::NeverConfirm,\nuse mod theme::mineTheme;');
  assert.equal(scopeOf(lines, 0, 'PastePolicy'), 'entity.name.type.enum.spar');
  assert.equal(scopeOf(lines, 0, 'NeverConfirm'), 'constant.other.enum.spar');
  assert.equal(scopeOf(lines, 1, 'theme'), 'entity.name.namespace.spar');
});

test('constructor calls and static factories stay highlighted in named argument values', async () => {
  const lines = await tokenize('return Theme().withAccent(\n    accent: Color.fromHex(value: "#8ab4f8").unwrap(),\n);');
  assert.equal(scopeOf(lines, 0, 'Theme'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 1, 'Color'), 'entity.name.type.spar');
  assert.equal(scopeOf(lines, 1, 'fromHex'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 1, 'unwrap'), 'entity.name.function.spar');
});

test('type unions retain type scopes after each bar', async () => {
  const lines = await tokenize([
    'typeDef Id = User | Admin;',
    'var who: User | Admin = current();',
    'var maybe: User | string = current();',
    'values.map(transform: |value: User| User(name: value.name));',
  ].join('\n'));
  for (const line of [0, 1]) {
    assert.equal(scopeOf(lines, line, 'User'), 'entity.name.type.spar');
    assert.equal(scopeOf(lines, line, 'Admin'), 'entity.name.type.spar');
    assert.equal(scopeOf(lines, line, '|'), 'keyword.operator.pipe.spar');
  }
  assert.equal(scopeOf(lines, 2, 'string'), 'support.type.builtin.spar');
  assert.deepEqual(lines[3].filter(token => token.text === 'User').map(token => token.scopes.at(-1)), [
    'entity.name.type.spar', 'entity.name.type.spar',
  ]);
});

test('canonical imports and numeric aliases are highlighted without legacy type aliases', async () => {
  const lines = await tokenize('use mod models as md;\nuse pkg std::fs::{readText};\nvar size: i64 = 1;\nvar ratio: f64 = 0.5;\nvar old: str = "x";\nimport "old.spar";');
  assert.equal(scopeOf(lines, 0, 'mod'), 'keyword.control.import.spar');
  assert.equal(scopeOf(lines, 1, 'pkg'), 'keyword.control.import.spar');
  assert.equal(scopeOf(lines, 2, 'i64'), 'support.type.builtin.spar');
  assert.equal(scopeOf(lines, 3, 'f64'), 'support.type.builtin.spar');
  assert.notEqual(scopeOf(lines, 4, 'str'), 'support.type.builtin.spar');
  assert.notEqual(scopeOf(lines, 5, 'import'), 'keyword.declaration.spar');
});

test('V1 numeric widths, suffixes, and conversions are scoped as single tokens', async () => {
  const lines = await tokenize('var small: i8 = 12i8;\nvar count: u32 = 255u32;\nvar ratio: f32 = 0.25f32;\nvar wide: u64 = u64(value: 12u64);');
  for (const [line, type, literal] of [[0, 'i8', '12i8'], [1, 'u32', '255u32'], [2, 'f32', '0.25f32'], [3, 'u64', '12u64']]) {
    assert.equal(scopeOf(lines, line, type), 'support.type.builtin.spar');
    assert.match(scopeOf(lines, line, literal), /^constant\.numeric\./);
  }
  assert.ok(lines[3].some(token => token.text === 'u64' && token.scopes.includes('support.function.builtin.spar')));
});

test('V1 attribute names and arguments have distinct scopes', async () => {
  const lines = await tokenize('#[derive(Clone, Eq)]\n#[attribute(target:AttributeTarget::Function)]\nstruct Route { path: string; };\n#[decorator(trace(maxdepth: 4))]\nfn handler() -> int { return 1; };');
  assert.equal(scopeOf(lines, 0, 'derive'), 'entity.other.attribute-name.spar');
  assert.notEqual(scopeOf(lines, 0, 'Clone'), 'entity.other.attribute-name.spar');
  assert.equal(scopeOf(lines, 1, 'attribute'), 'entity.other.attribute-name.spar');
  assert.notEqual(scopeOf(lines, 1, 'target'), 'entity.other.attribute-name.spar');
  assert.equal(scopeOf(lines, 3, 'decorator'), 'entity.other.attribute-name.spar');
  assert.notEqual(scopeOf(lines, 3, 'trace'), 'entity.other.attribute-name.spar');
});

test('trait declarations and implementations have declaration scopes', async () => {
  const lines = await tokenize('trait Describe { function describe(self) -> string; };\nimpl Describe for User { function describe(self) -> string { return self.name; }; };');
  assert.equal(scopeOf(lines, 0, 'trait'), 'keyword.declaration.spar');
  assert.equal(scopeOf(lines, 1, 'impl'), 'keyword.declaration.spar');
  assert.equal(scopeOf(lines, 1, 'Describe'), 'entity.name.type.spar');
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
  const lines = await tokenize('fn greet(name: string, version: int) -> string { return name; };');
  assert.equal(scopeOf(lines, 0, 'name'), 'variable.other.spar');
  assert.equal(scopeOf(lines, 0, 'version'), 'variable.other.spar');
});

test('task names take no brackets and are scoped as task names', async () => {
  const lines = await tokenize('task Build(release: bool) {\n    run { echo hi; };\n};');
  assert.equal(scopeOf(lines, 0, 'task'), 'keyword.declaration.task.spar');
  assert.equal(scopeOf(lines, 0, 'Build'), 'entity.name.namespace.task.spar');
});

test('parameterized task dependencies keep task metadata and value scopes', async () => {
  const lines = await tokenize('task StartUp {\n    dependsOn: [Default(name: "prod")];\n    run { echo start; };\n};');
  assert.equal(scopeOf(lines, 1, 'dependsOn'), 'support.type.property-name.task.spar');
  assert.notEqual(scopeOf(lines, 1, 'Default'), 'support.type.name.spar');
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
  const lines = await tokenize('#[cfg(os:OsTypes::Linux)]\nstruct Server { port: int = 1; };\nschema Server {\n    port: int;\n};');
  assert.equal(scopeOf(lines, 0, 'cfg'), 'entity.other.attribute-name.spar');
  assert.equal(scopeOf(lines, 2, 'schema'), 'keyword.declaration.type.spar');
});

test('generic method calls highlight the method and type argument', async () => {
  const lines = await tokenize('response.json<Record>();');
  assert.equal(scopeOf(lines, 0, 'json'), 'entity.name.function.spar');
  assert.equal(scopeOf(lines, 0, 'Record'), 'support.type.builtin.spar');
});

test('shell and __shell are not block keywords in user source', async () => {
  for (const opener of ['shell', '__shell']) {
    const lines = await tokenize(`${opener} {\n    ls -la;\n}`);
    assert.notEqual(scopeOf(lines, 0, opener), 'keyword.control.shell.spar');
    assert.ok(!lines[1].some((t) => t.scopes.some((s) => s.includes('meta.embedded.block.shell'))), opener);
  }
});

test('~ git status is a shell statement with an external command', async () => {
  const lines = await tokenize('fn f() -> ShellResult<int, string> {\n    ~ git status;\n    return ok(value: 0);\n};');
  assert.equal(scopeOf(lines, 1, '~'), 'keyword.control.shell.spar');
  assert.equal(scopeOf(lines, 1, 'git'), 'entity.name.function.command.shell.spar');
});
