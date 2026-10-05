# Changelog

## 0.6.5

- Highlight `const`, `await`, `impl`, package imports and `%` using the current Spar syntax.
- Add snippets for constants, enums, tuple bindings, async functions and named imports.
- Update the theme palette and language server compatibility check for Spar 0.6.4.

## 0.6.1

- Task syntax: `task Name` without brackets, and `run [spar|bash] [linux|macos|windows] { }` headers. The shell and OS words are scoped, `run bash` bodies are embedded bash, and bare or `run spar` bodies use the native Spar shell highlighting. The old `shell:` task field is no longer highlighted.
- Task completion works while you type (empty bodies, half-typed fields): metadata fields, `run` variants, run-header words, `true`/`false` values, task names in `dependsOn`, and task parameters inside `${`. Requires `spar-ls 0.5.1`.
- The `task` snippet is fixed (missing `;` after `run`), and a `runbash` snippet was added.
- Requires `spar 0.5.0` (task syntax change) and `spar-ls 0.5.1`.

## 0.6.0

- Fixed the language server failing to start: the client passed `--stdio` twice (once itself, once through the transport).
- The server compatibility check now reads the real `spar-ls --version` and requires `spar-ls >= 0.5.0 (intelligence-core-v2)`.
- New fixed color system: a single palette generates the Spar Dark and Spar Light themes and language-scoped defaults, so Spar colors stay consistent on any theme. Built-in and user-defined types and functions are colored differently; declaring words and control flow differ; type parameters have their own color.
- New `declarationKeyword` semantic token type (requires `spar-ls 0.5.0`).
- Grammar: Spar statements inside `shell { }` are no longer treated as shell arguments; `$( )` substitution, `key=value` arguments, `2>&1`, pipelines and backslash continuations are handled; generic arguments, type parameters and built-in calls (`int(...)`) are scoped; parameters named `name` or `version` are no longer scoped as package metadata.
- A Run button on `.spar` editors, a `task` snippet, `${` and `'` auto-closing, format on save, and completion settings tuned for `spar-ls`.
- Colors are now chosen for the active theme kind (bright for dark themes, deep for light themes, 7:1 contrast or better) and re-applied when the theme changes; `spar.colors.mode`, `Spar: Apply Colors for Current Theme` and `Spar: Reset Colors`.

## 0.5.0

- Added semantic-token mappings for Spar native shell commands, builtins, flags, arguments, operators, redirects, environment names and interpolation.
- Added resolved/unresolved/default-library semantic modifiers.
- Added native `shell {}` TextMate fallback highlighting and embedded Bash highlighting for `shell bash {}`.
- Added language-server restart, version and output commands plus a status indicator.
- Added current Spar function, shell function, startup and import snippets.
- Added Marketplace/readme assets and fixed previously missing icon files.

## 0.4.0

- Existing Spar scripting/configuration syntax support and `spar-ls` client integration.
