# Spar Language Support

**VS Code extension for the [Spar](https://github.com/oraclevs/spar) scripting language.**

Spar is a statically typed scripting language with native configuration, task automation, and packages. This extension adds syntax highlighting, real-time diagnostics, hover documentation, intelligent completions, formatting, configuration emission, and script execution for `.spar` files.

---

## Features

### Syntax highlighting

Full TextMate grammar for scripting and configuration constructs, including canonical `struct`, `type Name<T>`, `struct Name: Type<T>`, `List<T>`, `error`, `try`/`catch`, control flow, tasks, packages, and compatibility syntax.

### Real-time diagnostics

Errors are reported as you type, sourced from the full Spar compiler pipeline: lex, parse, name resolution, and type checking.

```
Cannot find name `Datbase` — did you mean `Database`?    [resolve]
Type mismatch: expected `int`, found `str`                [type]
Missing required schema field `port`                      [schema]
```

### Hover documentation

Hover over any symbol to see its type and resolved value.

- Variable hover: type and value
- Section hover: path and field summary
- Import alias hover: the exported symbols available from that file
- Field hover: declared type

### Completions

Context-aware completions include declarations and control-flow keywords, symbols after `::`, fields after `.`, task metadata, and imported exports. The bundled snippets cover concrete structs, typed structs, generic types, `List<T>` variables, and both catch forms.

### Structs, generic types, and errors

```spar
type Pair<T, V> {
    left: T;
    right: V;
};

struct Example: Pair<str, int> {
    left = "hello";
    right = 42;
};

function load() -> void {
    try {
        var values: List<str> = ["a", "b"];
    } catch err {
        println(err.message);
    }
};
```

Legacy section and `[T]` list-type syntax remains highlighted during migration, while formatting emits the canonical forms.

### Shell interpolation inside `run { }`

A `run { }` body is raw shell with three distinct escape forms — each gets its own grammar scope so they read as visually distinct:

| Syntax | Meaning | Scope |
|--------|---------|-------|
| `${var}` | Spar resolves it now, before the shell script is generated | `meta.embedded.expression.spar` (Spar-specific) |
| `#{VAR}` | Spar leaves it untouched — lowered to a literal `${VAR}` for bash to resolve at runtime | `keyword.other.escape.spar` (Spar-specific) |
| `$(cmd)` | Plain bash command substitution — Spar never touches it | `punctuation.definition.subshell.single.shell` (bash's own scope) |

The exact colors depend on your color theme. To pin them to a fixed blue / purple / amber regardless of theme, add this to your user `settings.json`:

```json
"editor.tokenColorCustomizations": {
  "textMateRules": [
    { "scope": "meta.embedded.expression.spar", "settings": { "foreground": "#569CD6" } },
    { "scope": "keyword.other.escape.spar", "settings": { "foreground": "#C586C0" } },
    { "scope": "punctuation.definition.subshell.single.shell", "settings": { "foreground": "#CE9178" } }
  ]
}
```

The first two scopes are Spar-specific and only affect `.spar` files. `$(cmd)` uses bash's own grammar scope instead of a Spar one — VS Code's bundled shell grammar already claims and colors `$(...)` on its own in every context we tested (bare, inside an assignment, inside a string), so a Spar-side rule for it never gets a chance to run; targeting bash's scope directly is what actually works. The tradeoff: that third rule also colors `$(...)` in plain `.sh`/`.bash` files, not just `.spar` ones.

### Formatting

Use **Format Document** (`Shift+Alt+F` / `⇧⌥F`) to format the open `.spar` file using the same engine as `spar fmt`. The formatter normalises spacing, indentation, and section layout.

### Commands

Open the Command Palette (`Ctrl+Shift+P` / `⌘⇧P`) and search for:

| Command | Description |
|---------|-------------|
| `Spar: Check File` | Run `spar check` on the active file and show results in the output panel |
| `Spar: Emit JSON` | Run `spar emit` on the active file and open the JSON output in a new editor tab |
| `Spar: Execute File` | Run `spar exec` on the active file and show output/status in the output panel |

---

## Requirements

The extension requires two binaries on your PATH:

| Binary | Purpose | Install |
|--------|---------|---------|
| `spar` | CLI — used by the Check File and Emit JSON commands | [Build from source](https://github.com/oraclevs/spar) |
| `spar-ls` | Language server — powers diagnostics, hover, completions, formatting | [Build from source](https://github.com/oraclevs/spar-ls) |

Both are Rust binaries installed from source:

```bash
# Install spar
git clone https://github.com/oraclevs/spar.git
cd spar && cargo build --release
sudo cp target/release/spar /usr/local/bin/

# Install spar-ls
git clone https://github.com/oraclevs/spar-ls.git
cd spar-ls && cargo build --release
sudo cp target/release/spar-ls /usr/local/bin/
```

---

## Installation

The extension is distributed as a `.vsix` file. Download the latest release from the [releases page](https://github.com/oraclevs/vscode-spar/releases) and install it:

```bash
code --install-extension vscode-spar-0.4.0.vsix
```

Or install from inside VS Code: **Extensions** → `...` menu → **Install from VSIX…**

---

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `spar.binaryPath` | `"spar"` | Path to the Spar CLI used for check, emit, and execute commands. |
| `spar.serverPath` | `"spar-ls"` | Path to the `spar-ls` binary. Use `"spar-ls"` to resolve from PATH, or set an absolute path if it is installed elsewhere. |

---

## Troubleshooting

**No diagnostics / hover not working**

The extension requires `spar-ls` to be on your PATH (or configured via `spar.serverPath`). Open the VS Code Output panel, select **Spar Language Server** from the dropdown, and check for startup errors.

**"spar-ls" not found**

Build and install `spar-ls` from source — see [Requirements](#requirements) above. After installing, restart VS Code.

**Format Document does nothing**

Ensure `spar-ls` is running (check the Output panel). The formatter is provided by the language server, not the extension itself.

---

## Related

- [spar](https://github.com/oraclevs/spar) — compiler, CLI, and full language documentation
- [spar-ls](https://github.com/oraclevs/spar-ls) — LSP server, editor setup for Neovim and Helix
- [tree-sitter-spar](https://github.com/oraclevs/tree-sitter-spar) — Tree-sitter grammar

---

## License

MIT — see [LICENSE](LICENSE).
