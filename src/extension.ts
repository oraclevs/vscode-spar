import * as path from 'path';
import * as cp from 'child_process';
import * as vscode from 'vscode';
import {
    LanguageClient,
    LanguageClientOptions,
    ServerOptions,
    TransportKind,
} from 'vscode-languageclient/node';

let client: LanguageClient | undefined;

export function activate(context: vscode.ExtensionContext): void {
    startLanguageServer(context);
    registerCommands(context);
}

function startLanguageServer(context: vscode.ExtensionContext): void {
    const config = vscode.workspace.getConfiguration('spar');
    const serverPath = config.get<string>('serverPath') || 'spar-ls';

    const serverOptions: ServerOptions = {
        run:   { command: serverPath, transport: TransportKind.stdio },
        debug: { command: serverPath, transport: TransportKind.stdio },
    };

    const clientOptions: LanguageClientOptions = {
        documentSelector: [{ scheme: 'file', language: 'spar' }],
        synchronize: {
            fileEvents: vscode.workspace.createFileSystemWatcher('**/*.spar'),
        },
    };

    client = new LanguageClient(
        'spar',
        'Spar Language Server',
        serverOptions,
        clientOptions,
    );

    context.subscriptions.push(client);
    client.start();
}

function registerCommands(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
        vscode.commands.registerCommand('spar.checkFile', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || editor.document.languageId !== 'spar') {
                vscode.window.showErrorMessage('Open a .spar file first.');
                return;
            }

            const filePath = editor.document.uri.fsPath;
            const channel = getOrCreateOutputChannel();
            channel.show(true);
            channel.appendLine(`\n── spar check: ${path.basename(filePath)} ──`);

            cp.execFile('spar', ['check', filePath], (err, stdout, stderr) => {
                const output = stdout || stderr;
                if (output) {
                    channel.appendLine(output.trimEnd());
                }
                if (!output && !err) {
                    channel.appendLine('No errors found.');
                }
            });
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('spar.emitJson', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || editor.document.languageId !== 'spar') {
                vscode.window.showErrorMessage('Open a .spar file first.');
                return;
            }

            const filePath = editor.document.uri.fsPath;

            cp.execFile('spar', ['emit', filePath], async (err, stdout, stderr) => {
                if (err) {
                    vscode.window.showErrorMessage(
                        `spar emit failed: ${stderr || err.message}`
                    );
                    return;
                }
                const doc = await vscode.workspace.openTextDocument({
                    language: 'json',
                    content:  stdout,
                });
                await vscode.window.showTextDocument(doc, { preview: true });
            });
        })
    );
}

let _channel: vscode.OutputChannel | undefined;
function getOrCreateOutputChannel(): vscode.OutputChannel {
    if (!_channel) {
        _channel = vscode.window.createOutputChannel('Spar');
    }
    return _channel;
}

export function deactivate(): Thenable<void> | undefined {
    return client?.stop();
}
