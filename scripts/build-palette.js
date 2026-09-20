#!/usr/bin/env node
// Generates everything colour-related from palette/palette.json so the themes,
// the language-scoped semantic defaults and the TextMate fallback rules cannot
// drift apart. `--check` verifies the checked-in output is current (used by tests).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const palette = JSON.parse(fs.readFileSync(path.join(root, 'palette', 'palette.json'), 'utf8'));
const check = process.argv.includes('--check');

function style(role, color) {
  return role.fontStyle ? { foreground: color, fontStyle: role.fontStyle } : color;
}

/** Semantic rules scoped to the spar language, e.g. "type.defaultLibrary:spar". */
function semanticRules(colors) {
  const rules = {};
  for (const [name, role] of Object.entries(palette.roles)) {
    const color = colors[name];
    if (!color) continue;
    for (const selector of role.semantic) rules[`${selector}:spar`] = style(role, color);
  }
  return rules;
}

/** TextMate rules scoped through the source.spar ancestor. */
function textMateRules(colors) {
  const rules = [];
  for (const [name, role] of Object.entries(palette.roles)) {
    const color = colors[name];
    if (!color || role.scopes.length === 0) continue;
    const settings = { foreground: color };
    if (role.fontStyle) settings.fontStyle = role.fontStyle;
    rules.push({ name, scope: role.scopes.map((scope) => `source.spar ${scope}`), settings });
  }
  return rules;
}

function theme(label, type, colors, background, foreground, extra) {
  return {
    $schema: 'vscode://schemas/color-theme',
    name: label,
    type,
    colors: { 'editor.background': background, 'editor.foreground': foreground, ...extra },
    semanticHighlighting: true,
    semanticTokenColors: semanticRules(colors),
    tokenColors: textMateRules(colors).map(({ scope, settings }) => ({ scope, settings })),
  };
}

const themes = {
  'themes/spar-dark.json': theme('Spar Dark', 'dark', palette.colors.dark, palette.backgrounds.themeDark, '#E6EDF3', {
    'editorCursor.foreground': '#58A6FF',
    'editorLineNumber.foreground': '#484F58',
    'editorLineNumber.activeForeground': '#8B949E',
    'editor.selectionBackground': '#264F78',
  }),
  'themes/spar-light.json': theme('Spar Light', 'light', palette.colors.light, palette.backgrounds.themeLight, '#1F2328', {
    'editorCursor.foreground': '#0969DA',
    'editorLineNumber.foreground': '#8C959F',
    'editorLineNumber.activeForeground': '#57606A',
    'editor.selectionBackground': '#B6D6F2',
  }),
};

const manifestPath = path.join(root, 'package.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.contributes.configurationDefaults = {
  ...manifest.contributes.configurationDefaults,
  'editor.semanticTokenColorCustomizations': { rules: semanticRules(palette.colors.universal) },
  'editor.tokenColorCustomizations': { textMateRules: textMateRules(palette.colors.universal) },
};
manifest.contributes.themes = [
  { label: 'Spar Dark', uiTheme: 'vs-dark', path: './themes/spar-dark.json' },
  { label: 'Spar Light', uiTheme: 'vs', path: './themes/spar-light.json' },
];

// Rules the extension applies at runtime, keyed by theme kind (see src/colorApply.ts).
const runtime = {};
for (const kind of ['dark', 'light']) {
  runtime[kind] = {
    semantic: semanticRules(palette.colors[kind]),
    textMate: textMateRules(palette.colors[kind]).map((rule) => ({ ...rule, name: `spar:${rule.name}` })),
  };
}

const outputs = { ...themes, 'package.json': manifest, 'src/generated/palette-rules.json': runtime };
let stale = false;
for (const [file, value] of Object.entries(outputs)) {
  const target = path.join(root, file);
  const text = `${JSON.stringify(value, null, 2)}\n`;
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
      console.error(`stale: ${file} (run node scripts/build-palette.js)`);
      stale = true;
    }
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
}
if (check && stale) process.exit(1);
if (!check) console.log('[spar] palette outputs written');
