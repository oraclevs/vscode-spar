# Changelog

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
