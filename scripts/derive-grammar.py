#!/usr/bin/env python3
"""Derives syntaxes/spar.tmLanguage.json from Codex's 0.5.0 grammar.

Run once from the extension root:  python3 scripts/derive-grammar.py
After the initial derivation the JSON is maintained by hand and protected by
test/grammar.test.js; this script is kept for provenance.
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT.parent / 'vscode-spar-0.5.0' / 'syntaxes' / 'spar.tmLanguage.json'
OUT = ROOT / 'syntaxes' / 'spar.tmLanguage.json'

g = json.load(open(SRC))
R = g['repository']

BUILTINS = "cd|pwd|dirs|pushd|popd|alias|unalias|export|unset|source|reload|exit|logout|exec|history|jobs|fg|bg|wait|disown|kill|which|type|command|builtin|hash|echo|printf|read|umask|ulimit|help|deactivate|path"
SPAR_KW = "var|mut|return|break|continue"
CTRL_KW = "if|else|for|try|catch"
START = r"(?:^|(?<=[;{}(]))\s*"
ENV = r"((?:[A-Za-z_]\w*=\S*\s+)*)"

env_patterns = [{"match": r"([A-Za-z_]\w*)(=)(\S*)", "captures": {
    "1": {"name": "variable.other.environment.shell.spar"},
    "2": {"name": "keyword.operator.assignment.shell.spar"},
    "3": {"name": "string.unquoted.argument.shell.spar"}}}]

def cmd_captures(builtin):
    return {"1": {"patterns": env_patterns},
            "2": {"name": ("support.function.builtin.shell.spar" if builtin else "entity.name.function.command.shell.spar")}}

R['native_shell_comment'] = {"name": "comment.line.double-slash.spar", "match": "//.*$"}

# A shell body is a mix of Spar statements and native commands: dispatch per statement.
R['native_shell_body'] = {"patterns": [
    {"include": "#native_shell_comment"},
    {"include": "#block_comment"},
    {"include": "#shell_spar_control"},
    {"include": "#shell_spar_statement"},
    {"include": "#native_shell_braces"},
    {"include": "#native_shell_builtin_statement"},
    {"include": "#native_shell_command_statement"},
    {"include": "#native_shell_operator"},
]}

R['shell_spar_control'] = {
    "begin": START + r"\b(if|else\s+if|else|for|try|catch)\b",
    "beginCaptures": {"1": {"name": "keyword.control.spar"}},
    "end": r"(?=\{)|;",
    "patterns": [{"include": "$self"}]}

R['shell_spar_statement'] = {"patterns": [
    {"begin": START + r"\b(var|mut)\b",
     "beginCaptures": {"1": {"name": "keyword.declaration.variable.spar"}},
     "end": r";|(?=\})",
     "patterns": [{"include": "$self"}]},
    {"begin": START + r"\b(return|break|continue)\b",
     "beginCaptures": {"1": {"name": "keyword.control.spar"}},
     "end": r";|(?=\})",
     "patterns": [{"include": "$self"}]},
    {"begin": START + r"(?=[A-Za-z_]\w*\s*\(|[A-Za-z_]\w*(?:::\w+)*\s+(?:=|\+=|-=)\s)",
     "end": r";|(?=\})",
     "patterns": [{"include": "$self"}]}]}

def stmt(builtin):
    word = (r"\b(" + BUILTINS + r")\b") if builtin else (r"(?!(?:" + SPAR_KW + "|" + CTRL_KW + r")\b)([A-Za-z_./~][\w./~:+-]*)")
    return {"begin": START + ENV + word,
            "beginCaptures": cmd_captures(builtin),
            # ends at `;`, or at end of line unless the line ends with a backslash
            "end": r";|(?<!\\)(?=\n)|(?=\}|\))",
            "endCaptures": {"0": {"name": "keyword.operator.shell.spar"}},
            "patterns": [{"include": "#native_shell_statement_body"}]}
R['native_shell_builtin_statement'] = stmt(True)
R['native_shell_command_statement'] = stmt(False)

R['native_shell_statement_body'] = {"patterns": [
    {"include": "#native_shell_interpolation"},
    {"include": "#command_substitution"},
    {"include": "#native_shell_double_string"},
    {"include": "#native_shell_single_string"},
    {"include": "#native_shell_comment"},
    {"include": "#native_shell_redirect"},
    # the command after a pipe / && / || / &
    {"match": r"(\|\||&&|\||&(?!>))\s*" + ENV + r"(?:\b(" + BUILTINS + r")\b|(?!(?:" + SPAR_KW + r")\b)([A-Za-z_./~][\w./~:+-]*))?",
     "captures": {"1": {"name": "keyword.operator.shell.spar"}, "2": {"patterns": env_patterns},
                  "3": {"name": "support.function.builtin.shell.spar"}, "4": {"name": "entity.name.function.command.shell.spar"}}},
    {"include": "#native_shell_flag"},
    {"include": "#native_shell_argument"},
]}
R['native_shell_redirect'] = {"name": "keyword.operator.redirect.shell.spar", "match": r"\d*>&\d+|\d*(?:>>?|<<?)|&>>?|<>"}
R['native_shell_flag'] = {"match": r"(?<![\w])(--?[A-Za-z0-9][\w:-]*)(=[^\s;|&<>]*)?",
                          "captures": {"1": {"name": "constant.other.option.shell.spar"}, "2": {"name": "string.unquoted.argument.shell.spar"}}}
R['native_shell_argument'] = {"name": "string.unquoted.argument.shell.spar", "match": r"[^\s;|&<>()\"'${}]+"}

R['command_substitution'] = {
    "name": "meta.embedded.command-substitution.spar",
    "begin": r"\$\(", "beginCaptures": {"0": {"name": "punctuation.definition.template-expression.begin.spar"}},
    "end": r"\)", "endCaptures": {"0": {"name": "punctuation.definition.template-expression.end.spar"}},
    "patterns": [{"include": "#native_shell_builtin_statement"}, {"include": "#native_shell_command_statement"}]}

R['native_shell_block']['patterns'] = [{"include": "#native_shell_body"}]
R['native_shell_braces']['patterns'] = [{"include": "#native_shell_body"}]
# `$( )` also appears in ordinary Spar expressions
g['patterns'].insert(g['patterns'].index({"include": "#strings"}), {"include": "#command_substitution"})

# ---- Spar side: type annotations, generics, built-in calls ----
BT = r"int|float|str|bool|void|shell|error|section|List|Map|Promise|Bytes"
R['type_expression'] = {"patterns": [
    {"name": "support.type.builtin.spar", "match": r"\b(?:" + BT + r")\b(?!\s*<)"},
    {"begin": r"\b([A-Za-z_]\w*)\s*(<)",
     "beginCaptures": {"1": {"patterns": [{"name": "support.type.builtin.spar", "match": r"\b(?:List|Map|Promise)\b"},
                                          {"name": "entity.name.type.spar", "match": r"\w+"}]},
                       "2": {"name": "punctuation.definition.typeparameters.begin.spar"}},
     "end": r">", "endCaptures": {"0": {"name": "punctuation.definition.typeparameters.end.spar"}},
     "patterns": [{"include": "#type_expression"}, {"name": "punctuation.separator.spar", "match": ","}]},
    {"name": "entity.name.type.spar", "match": r"\b[A-Z]\w*\b(?!\s*::)"},
    {"name": "punctuation.definition.list.spar", "match": r"[\[\]]"},
    {"name": "keyword.operator.optional.spar", "match": r"\?"},
]}
R['type_annotation'] = {
    "begin": r"(:|->)\s*(?=(?:\[\s*)?(?:(?:" + BT + r")\b|[A-Z]\w*\b(?!\s*::)))",
    "beginCaptures": {"1": {"name": "punctuation.separator.type-annotation.spar"}},
    "end": r"(?=[=;,){}\]]|$)",
    "patterns": [{"include": "#type_expression"}]}
R['builtin_function_calls'] = {
    "match": r"\b(int|float|str|bool|len|env|print|println|assert)(?=\s*\()",
    "captures": {"1": {"name": "support.function.builtin.spar"}}}

def _generic(kw, name_scope):
    return {"match": r"\b(" + kw + r")\s+([A-Za-z_]\w*)\s*(<)([^>]*)(>)",
            "captures": {"1": {"name": "keyword.declaration." + kw + ".spar"}, "2": {"name": name_scope},
                         "3": {"name": "punctuation.definition.typeparameters.begin.spar"},
                         "4": {"patterns": [{"name": "entity.name.type.parameter.spar", "match": r"[A-Za-z_]\w*"},
                                            {"name": "punctuation.separator.spar", "match": r","}]},
                         "5": {"name": "punctuation.definition.typeparameters.end.spar"}}}
R['generic_parameter_lists'] = {"patterns": [_generic("function", "entity.name.function.spar"),
                                             _generic("type", "entity.name.type.spar"),
                                             _generic("struct", "entity.name.namespace.spar")]}

top = g['patterns']
def ins_before(name, rule):
    i = top.index({"include": "#" + name})
    top.insert(i, {"include": "#" + rule})
ins_before('function_declarations', 'generic_parameter_lists')
ins_before('variable_declarations', 'type_annotation')
ins_before('types', 'builtin_function_calls')

# declaration keywords are a different role from control flow (own colour)
R['declaration_keywords'] = {"name": "keyword.declaration.spar", "match": r"\b(export|import|dynamic|as|private|struct|async|mut)\b"}
ins_before('keywords', 'declaration_keywords')

# package property names are reserved only in `name = value` fields, never `name: type` parameters
for pat in R['package_metadata']['patterns']:
    if pat.get('name') == 'support.type.property-name.package-metadata.spar':
        pat['match'] = pat['match'].replace('(?=\\s*(?::|=))', '(?=\\s*=(?!=))')

# obsolete rules replaced by the statement-level ones above
for dead in ['native_shell_builtin', 'native_shell_command', 'native_shell_environment']:
    R.pop(dead, None)

OUT.parent.mkdir(exist_ok=True)
json.dump(g, open(OUT, 'w'), indent=1)
print('wrote', OUT)
