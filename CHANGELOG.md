# Changelog

## [0.4.0] — 2026-09-17

### Added

- Canonical highlighting for `struct`, `type Name<T>`, colon-based struct conformance, `List<T>`, `error`, and bound or ignored `catch` forms.
- Snippets for concrete and typed structs, generic types, lists, and try/catch.
- Block indentation and region-folding language configuration.

### Changed

- Package manifest and lockfile fallback highlighting now recognizes canonical struct syntax and inferred typed-struct fields.
- Built-in type highlighting now includes `List`, `error`, and `shell`.
- Legacy section, type, and list syntax remains supported during migration.

## [0.3.1] — 2026-09-15

### Fixed

- Added structural highlighting for declarations, assignment targets, indexed loop bindings, and shebangs.
- Added immediate fallback highlighting for typed `spar.package.spar` and `spar.package.lock.spar` metadata before semantic tokens arrive.

## [0.3.0] — 2026-09-15

### Added

- Phase 0 scripting highlighting for `mut`, `break`, `continue`, and `void`.
- `Spar: Execute File` command backed by `spar exec`.
- Explicit `spar.binaryPath` setting for CLI commands.

### Changed

- Repositioned the extension around Spar's scripting-first identity while preserving configuration and task tooling.

## [0.2.9] — 2026-09-09

### Fixed

- Task names, `dependsOn` references, and every task metadata field label (`description`, `quiet`, `dependsOn`, ...) were rendering fully unstyled/default-colored in every color theme — `spar-ls` emits these as semantic token types `task`/`taskField`, but the extension never declared a fallback scope for either, so VS Code had nothing to color them with regardless of theme. Both now map to the same TextMate scopes the static grammar already uses for these elements (`entity.name.namespace.task.spar`, `support.type.property-name.task.spar`), so they're styled correctly whether or not semantic highlighting is active.
- Declared `section`, `task`, `taskField`, and `functionGroup` via `contributes.semanticTokenTypes` with a `superType` fallback (`namespace`, `function`, `property`, `namespace` respectively) — previously only implied through `semanticTokenScopes`, with no `superType`, so a theme with semantic-token-aware rules but no rule matching the exact custom type name would leave these elements uncolored. This is the likely cause of highlighting looking fine in some themes and invisible in others.
- The OS label in `run windows { ... }`/`run linux { ... }`/`run macos { ... }` used `entity.name.tag.os.spar`, reusing HTML/XML's markup-tag scope for a plain identifier — changed to `constant.language.os.spar`, consistent with how `true`/`false` are already scoped (`constant.language.boolean.spar`).

## [0.2.8] — 2026-08-30

### Fixed

- `dependsOn: [Icons, Splash]` — the first entry in a `dependsOn` list (or any bracketed identifier list) was misclassified as a type reference, coloring it differently from the rest of the list. A too-broad heuristic ("PascalCase identifier after a colon is a type annotation") didn't exclude `dependsOn`'s list of bare task-name references. Verified with a real tokenizer that both the fixed case and the legitimate type-annotation cases the heuristic was built for (`field: TypeName;`, `field?: [TypeName];`, `-> TypeName`) still work correctly

## [0.2.7] — 2026-08-30

### Changed

- The `os` task-metadata field is no longer highlighted (`os: [...]` is being replaced by OS-conditional `run` blocks in the language)
- `run` blocks now support an optional OS label — `run windows { ... }`, `run linux { ... }`, `run macos { ... }` — highlighted with its own scope (`entity.name.tag.os.spar`), distinct from the `run` keyword itself; bare `run { ... }` blocks are unaffected

## [0.2.6] — 2026-08-30

### Fixed

- User-declared type, enum, and function-group names now keep distinct semantic colors at reference sites, including type annotations, `->` section bindings, `Name::member` value expressions, and selective import lists; TextMate fallbacks cover the syntactically unambiguous local reference forms before `spar-ls` finishes analysis

## [0.2.5] — 2026-08-30

### Changed

- The environment-loading file pragma is now `@LoadEnv`, with string highlighting for its optional custom path argument, as in `@LoadEnv(".env.production")`

## [0.2.4] — 2026-08-30

### Fixed

- `#{...}` was still swallowed as flat, uncolored bash string content whenever it appeared inside a `"..."` string (the overwhelmingly common case — e.g. `"#{KUDICALL_RO_PASSWORD:-}"`) — its grammar rule was only reachable at the top level of a `run { }` block, never inside bash's own nested string rule. There was already a working `injections` block in the grammar handling this exact problem for `${...}` (added previously, easy to miss); `#{...}` just needed to be added to the same injection. Verified with the tokenizer harness: `#{...}` now gets its own scope at any nesting depth, matching `${...}`'s behavior

## [0.2.3] — 2026-08-30

### Fixed

- 0.2.2's `$(...)` grammar rule (`meta.embedded.expression.subshell.spar`) never actually fired — verified with a real TextMate tokenizer, not just visual inspection. VS Code's bundled bash grammar already claims and colors `$(...)` on its own (`meta.scope.subshell` / `punctuation.definition.subshell.single.shell`) in every context tested (bare, inside an assignment, inside a string), so the Spar-side rule was dead code sitting behind it. Removed the rule; the README's color-customization snippet now targets bash's real scope instead, which is what actually renders

## [0.2.2] — 2026-08-30

### Added

- `#{...}` (the shell-escape form of `${...}`, used to write a literal `${VAR}` that bash resolves at runtime instead of Spar) now has its own grammar rule — previously unscoped, so bash's grammar read the leading `#` as a comment and everything after it disappeared
- README documents the three interpolation forms (`${...}`, `#{...}`, `$(...)`) and includes a `tokenColorCustomizations` snippet to pin them to a fixed color set regardless of the active theme

## [0.2.1] — 2026-08-30

### Added

- TextMate grammar coverage for `task [Name](params) { ... }` declarations: the task keyword/name, parameter lists (including `*variadic` and `= default`), metadata fields (`description`, `default`, `quiet`, `private`, `group`, `confirm`, `os`, `dependsOn`, `cwd`, `shell`, `env`, `run`), and `@LoadEnv`/`@SchemaFile` pragmas
- `run { ... }` blocks now get real shell syntax highlighting via a `source.shell` grammar injection, with `${...}` interpolation still highlighted as a Spar expression island inside it
- Grammar coverage for `enum`/`functionGroup` declarations, previously unscoped
- `spar-ls` task-awareness: field/parameter/`dependsOn` completions inside `task` bodies, hover on task names and parameters, distinct semantic-token colors for tasks vs. ordinary sections/functions, and cross-file Find All References

### Fixed

- The extension now falls back to common install locations (`~/.cargo/bin`, `/usr/local/bin`, `/opt/homebrew/bin`) when locating the `spar`/`spar-ls` binaries, since GUI-launched VS Code often doesn't inherit a shell's PATH

## [0.1.1] — 2026-08-25

### Added

- TextMate grammar coverage for Spar v2 syntax: `type`/`Schema`/`SchemaFrom` declarations, `self::` references, `import type {...} from`, `import asPartOf`, the `->` type-binding/return-type arrow, and comparison/logical operators (`== != < > <= >= && || !`) — none of these were highlighted at all before
- `type` semantic token scope mapping, matching the new TYPE token spar-ls now emits for type declarations, `-> TypeName` bindings, and Schema/SchemaFrom names

## [0.1.0] — 2026-07-04

Initial release.

### Added

- TextMate grammar for `.spar` files with full language coverage: variables, sections, types, operators, string interpolation, block and line comments, imports, schema declarations
- Syntax highlighting via `contributes.languages` and `contributes.grammars`
- File icon for `.spar` files (anchor motif) using `languages[].icon` — works alongside any active icon theme without replacing it
- LSP client connecting to `spar-ls` over stdio
- Real-time diagnostics (lex, parse, resolve, type-check errors)
- Hover documentation for variables, sections, fields, and import aliases
- Completions triggered on `::`
- Semantic token coloring for functions, variables, parameters, properties, and namespaces
- Format Document command (via `spar-ls` formatting provider)
- `Spar: Check File` command — runs `spar check` and shows output in the Spar output channel
- `Spar: Emit JSON` command — runs `spar emit` and opens the result as a JSON document
- `spar.serverPath` configuration setting for non-PATH binary locations
# 0.2.0

- Added go-to-definition across local declarations and imported Spar files.
- Added inferred expression types and section container details to hover.
- Refined semantic and TextMate highlighting for keywords, types, sections, functions, and parameters.
