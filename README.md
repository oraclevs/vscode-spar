# Spar for Visual Studio Code

First-party editing support for **Spar**, the typed scripting and configuration language used by Sparsh.

## Highlights

- Syntax highlighting for Spar declarations, types, imports, tasks, configuration and scripting.
- Native `shell { ... }` highlighting for commands, builtins, flags, arguments, operators, redirects, environment names and `${...}` interpolation.
- Embedded Bash highlighting inside `shell bash { ... }` blocks.
- `spar-ls` integration for diagnostics, formatting, hover, go-to-definition, references, workspace symbols, rename, semantic highlighting, signature help, named-argument completion, import completion and auto-import actions.
- Snippets for functions, shell-returning functions, the canonical `startup()` hook and import forms.
- Commands to check, execute and emit Spar files, restart the language server, show its version and open its logs.

## Requirements

Install `spar` and `spar-ls` and make them available on `PATH`. Cargo installs under `~/.cargo/bin` are discovered automatically when VS Code is launched without your interactive shell environment.

You can also configure explicit paths:

```json
{
  "spar.binaryPath": "/absolute/path/to/spar",
  "spar.serverPath": "/absolute/path/to/spar-ls"
}
```

## IntelliSense

With the intelligence-core `spar-ls`, Ctrl+Space can complete exports inside imports and named function arguments. Signature help is provided while entering function calls, and workspace-aware navigation/rename works across imported Spar files.

Example:

```spar
import pkg { readText } from "std/fs";

function show(path: str) -> shell {
    return shell {
        echo "${readText(path: path)}";
    };
};
```

## Native and foreign shell blocks

```spar
return shell {
    cargo build --release;
};
```

Native shell tokens are refined semantically by `spar-ls`, including resolved/unresolved command state.

For Bash-specific syntax, use a foreign shell block:

```spar
return shell bash {
    for file in *.txt; do
        echo "$file"
    done
};
```

VS Code delegates the contents of that region to its Shell Script grammar.

## Commands

Open the Command Palette and search for **Spar:**.

- `Spar: Check File`
- `Spar: Execute File`
- `Spar: Emit JSON`
- `Spar: Restart Language Server`
- `Spar: Show Language Server Version`
- `Spar: Show Language Server Output`

## Troubleshooting

Run **Spar: Show Language Server Version** to verify the binary VS Code actually launched. Use **Spar: Show Language Server Output** for protocol/server logs. If VS Code cannot locate the server, set `spar.serverPath` explicitly.
