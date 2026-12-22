# Changelog

## 0.6.14

- Add a Spar-specific Format Document command and Shift+Alt+F shortcut. Keep format on save enabled for Spar files.

## 0.6.13

- Package the client with its `intelligence-core-v6` server check. Typed Sparsh config package completion, hover, definitions, and diagnostics passed an LSP protocol check.

## 0.6.11

- Add a typed parsing snippet. The updated language server completes `parse<T>()` and shows its `Result<T, ParseError>` signature and error behavior.
- Show documentation alongside collection method suggestions, including `len` and `sorted`.

## 0.6.10

- Require the language server fix for inferred struct locals and constructor member suggestions in incomplete statements.

## 0.6.9

- Require the updated language server for member, trait, type, and attribute suggestions while source is incomplete.
- Run lenses follow `#[cfg]` so they appear only for an active `main` function.

## 0.6.8

- Require the repaired `intelligence-core-v4` language server for imported method completion, navigation, and current diagnostics.

## 0.6.7

- Highlight `typeDef`, type unions, `scope`, `match`, `FixedList`, `Record`, `Dynamic`, checked casts, and numeric separators before semantic tokens arrive.
- Highlight const generic declarations and numeric type arguments, with snippets for const generic functions, structs, and type aliases.
- Run CodeLens actions now open their target file and save pending edits before execution.
- Require the `intelligence-core-v3` server build for match-arm navigation, diagnostics, and quick fixes.

## 0.6.6

- Recognize the V1 fixed-width numeric types and literal suffixes in fallback highlighting.
- Distinguish attribute names from their arguments in `derive`, `attribute`, `decorator`, and `cfg` forms.
- Add trait, derived struct, and explicit output record snippets. Update examples to use `use` imports and `string`.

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
