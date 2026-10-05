import * as vscode from 'vscode';
import { Palette, Written, paletteKindFor, planColorReset, planColorUpdate } from './colorPlan';
import rules from './generated/palette-rules.json';

const WRITTEN_KEY = 'spar.colors.written';
const APPLIED_KIND_KEY = 'spar.colors.appliedKind';

const palettes = rules as unknown as { dark: Palette; light: Palette };

function mode(): 'auto' | 'off' {
    return vscode.workspace.getConfiguration('spar').get<'auto' | 'off'>('colors.mode', 'auto');
}

function existingSettings() {
    const editor = vscode.workspace.getConfiguration('editor');
    return {
        editor,
        existing: {
            semantic: editor.inspect<Record<string, unknown>>('semanticTokenColorCustomizations')?.globalValue,
            textMate: editor.inspect<Record<string, unknown>>('tokenColorCustomizations')?.globalValue,
        },
    };
}

/**
 * The static defaults can only be one compromise palette for every theme. Here
 * the extension picks the bright (dark theme) or deep (light theme) palette that
 * matches the active theme and keeps it in sync when the theme changes.
 */
export async function applySparColors(context: vscode.ExtensionContext, force = false): Promise<void> {
    if (mode() === 'off') {
        return;
    }
    const kind = paletteKindFor(vscode.window.activeColorTheme.kind);
    // Include palette contents: an extension upgrade must refresh unchanged themes.
    const appliedPalette = `${kind}:${JSON.stringify(palettes[kind])}`;
    if (!force && context.globalState.get<string>(APPLIED_KIND_KEY) === appliedPalette) {
        return;
    }
    const { editor, existing } = existingSettings();
    const plan = planColorUpdate(palettes[kind], existing, context.globalState.get<Written>(WRITTEN_KEY));
    await editor.update('semanticTokenColorCustomizations', plan.semantic, vscode.ConfigurationTarget.Global);
    await editor.update('tokenColorCustomizations', plan.textMate, vscode.ConfigurationTarget.Global);
    await context.globalState.update(WRITTEN_KEY, plan.written);
    await context.globalState.update(APPLIED_KIND_KEY, appliedPalette);
}

export async function resetSparColors(context: vscode.ExtensionContext): Promise<void> {
    const { editor, existing } = existingSettings();
    const reset = planColorReset(existing, context.globalState.get<Written>(WRITTEN_KEY));
    await editor.update('semanticTokenColorCustomizations', reset.semantic, vscode.ConfigurationTarget.Global);
    await editor.update('tokenColorCustomizations', reset.textMate, vscode.ConfigurationTarget.Global);
    await context.globalState.update(WRITTEN_KEY, undefined);
    await context.globalState.update(APPLIED_KIND_KEY, undefined);
}

export function registerColorSync(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
        vscode.window.onDidChangeActiveColorTheme(() => void applySparColors(context)),
        vscode.workspace.onDidChangeConfiguration((event) => {
            if (event.affectsConfiguration('spar.colors.mode')) {
                void (mode() === 'off' ? resetSparColors(context) : applySparColors(context, true));
            }
        }),
        vscode.commands.registerCommand('spar.applyColors', () => applySparColors(context, true)),
        vscode.commands.registerCommand('spar.resetColors', () => resetSparColors(context)),
    );
    void applySparColors(context);
}
