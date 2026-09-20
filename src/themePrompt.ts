import * as vscode from 'vscode';
import { chooseSparTheme } from './themeChoice';

const DISMISSED_KEY = 'spar.themePrompt.dismissed';

/** One-time offer to switch to the matching Spar theme; never repeats once answered. */
export async function maybePromptForTheme(context: vscode.ExtensionContext): Promise<void> {
    if (context.globalState.get<boolean>(DISMISSED_KEY)) {
        return;
    }
    const current = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme');
    const target = chooseSparTheme(vscode.window.activeColorTheme.kind, current);
    if (!target) {
        return;
    }
    const use = `Use ${target}`;
    const choice = await vscode.window.showInformationMessage(
        'Spar ships a color theme tuned for Spar code (commands, flags, types, built-ins). Switch to it?',
        use,
        'Not now',
        "Don't ask again",
    );
    if (choice === use) {
        await vscode.workspace.getConfiguration('workbench')
            .update('colorTheme', target, vscode.ConfigurationTarget.Global);
        await context.globalState.update(DISMISSED_KEY, true);
    } else if (choice === "Don't ask again") {
        await context.globalState.update(DISMISSED_KEY, true);
    }
}
