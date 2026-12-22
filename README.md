# Spar for Visual Studio Code

First-party editing support for **Spar**, a statically typed programming language with packages, tasks, and native configuration output. Sparsh is one application built on it.

## Highlights

- **A color system with meaning.** Hue says what a token is, and the built-in modifier says where it comes from: declaring words (`var`, `const`, `fn`, `export`) and control flow (`if`, `for`, `return`) differ; built-in types and functions (`int`, `string`, `List`, `int()`) differ from your own; type parameters and enum members have their own colors.
- **Native `~ command;` highlighting.** Commands (resolved ones green, unresolved ones red), builtins, flags, arguments, operators, redirects, environment assignments, `${...}` interpolation and `$(...)` substitution. Ordinary Spar statements next to a `~` statement (`var`, `if`, `for`, calls) stay Spar.
- **Readable on any theme.** Spar colors are scoped to Spar files and keep their meaning when you change theme. The extension picks a bright palette (7:1 contrast or better) for dark themes and a deep one for light themes, and switches automatically when you change theme. `Spar Dark` and `Spar Light` are also included. Set `spar.colors.mode` to `off` to stop the extension from writing colors, or run **Spar: Reset Colors**.
- **`spar-ls` integration:** diagnostics, formatting (on save by default, or Shift+Alt+F while editing), hover, go-to-definition, references, workspace symbols, rename, signature help, and completion for locals, fields, trait methods, types, named arguments, imports, and attribute options. Completion details explain the available syntax as you type.
- **Current language syntax.** Fallback highlighting covers `typeDef`, type unions, `scope`, `match`, `FixedList`, `Record`, `Dynamic`, checked casts, numeric separators, and const generic parameters such as `<const N: int>`. The language server supplies diagnostics and navigation for these forms.
- **Import discovery.** Type `use pkg std::fs::{ ` and press Ctrl+Space to see the module's exports.
- Snippets for functions, constants, enums, traits, derived and const generic structs, const generic functions and type aliases, explicit output records, tasks and `use` imports.
- A Run button for `.spar` files, plus commands to check files, restart the language server, show its version and open its logs.

## Requirements

Install matching `spar` and `spar-ls` beta builds and make them available on `PATH`. This beta is tested with `spar-ls` 0.6.4-beta.1 and requires the `intelligence-core-v6` build marker. Cargo installs under `~/.cargo/bin` are discovered automatically when VS Code is launched without your interactive shell environment.

You can also configure explicit paths:

```json
{
  "spar.binaryPath": "/absolute/path/to/spar",
  "spar.serverPath": "/absolute/path/to/spar-ls"
}
```

To work on the standalone Standard Library 2.0 development package, set `spar.stdlibRoot` to its absolute directory and run **Spar: Restart Language Server**. The setting is passed to both the language server and the extension's check and run commands. Leave it empty to use the compiler's bundled standard library.

## Changing a color

The extension writes its palette into your user settings (`editor.semanticTokenColorCustomizations` and `editor.tokenColorCustomizations`, rules named `spar:*`). It never overwrites a color you have edited, and other rules are left alone. Your own colors win: For example, to make shell flags brighter:

```json
"editor.semanticTokenColorCustomizations": {
  "rules": { "shellFlag:spar": "#FFD866" }
}
```

Selectors follow `tokenType.modifier:spar`: `keyword`, `declarationKeyword`, `type`, `type.defaultLibrary`, `function`, `function.defaultLibrary`, `parameter`, `shellCommand`, `shellCommand.unresolved`, `shellBuiltin`, `shellFlag`, `shellArgument`, `shellOperator`, `shellRedirect`, `shellEnvironment`, `shellInterpolation`.

## IntelliSense

With the intelligence-core `spar-ls`, Ctrl+Space can complete exports inside imports and named function arguments. Signature help is provided while entering function calls, and workspace-aware navigation/rename works across imported Spar files.

Example:

```spar
use pkg std::fs::{readText};

fn show(path: string) -> ShellResult<int, string> {
    ~ echo "${readText(path: path)}";
    return ok(value: 0);
};
```

## Shell statements

```spar
fn build() -> ShellResult<int, string> {
    ~ cargo build --release;
    return ok(value: 0);
};
```

`~` followed by whitespace starts a shell statement. Native shell tokens are refined semantically by `spar-ls`, including resolved/unresolved command state.

## Commands

Open the Command Palette and search for **Spar:**.

- `Spar: Check File`
- `Spar: Format Document` (Shift+Alt+F in a Spar editor)
- `Spar: Execute File`
- `Spar: Restart Language Server`
- `Spar: Show Language Server Version`
- `Spar: Show Language Server Output`

Spar files format on save by default. To format before saving, use **Spar: Format Document** or press Shift+Alt+F. The language server formats syntactically valid source; if the document has incomplete syntax, finish or correct it and format again.

## Troubleshooting

Run **Spar: Show Language Server Version** to verify the binary VS Code actually launched. Use **Spar: Show Language Server Output** for protocol/server logs. If VS Code cannot locate the server, set `spar.serverPath` explicitly.
