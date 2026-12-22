import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as cp from 'child_process';
import * as vscode from 'vscode';
import {
    LanguageClient,
    LanguageClientOptions,
    ServerOptions,
    TransportKind,
} from 'vscode-languageclient/node';
import { registerColorSync } from './colorApply';
import { REQUIRED_SERVER, checkServerCompatibility, parseServerVersion } from './serverVersion';

let client: LanguageClient | undefined;
let languageServerChannel: vscode.LogOutputChannel | undefined;
let languageServerStatus: vscode.StatusBarItem | undefined;

// Fallback install locations to check when a binary isn't found on PATH.
// GUI-launched VS Code often doesn't inherit the shell's PATH (e.g. it
// doesn't source .zshrc/.bashrc), so a `cargo install`-only binary in
// ~/.cargo/bin can be invisible to the extension even though it's on the
// user's PATH in every terminal.
function fallbackDirs(): string[] {
    return [
        path.join(os.homedir(), '.cargo', 'bin'),
        '/usr/local/bin',
        '/opt/homebrew/bin',
        '/usr/bin',
    ];
}

function isExecutableFile(candidate: string): boolean {
    try {
        const stat = fs.statSync(candidate);
        return stat.isFile();
    } catch {
        return false;
    }
}

function existsOnPath(name: string): boolean {
    const pathEnv = process.env.PATH || '';
    const exeName = process.platform === 'win32' && !name.endsWith('.exe') ? `${name}.exe` : name;
    for (const dir of pathEnv.split(path.delimiter)) {
        if (dir && isExecutableFile(path.join(dir, exeName))) {
            return true;
        }
    }
    return false;
}

/**
 * Resolve a binary name/path to something we're confident will spawn.
 * - An absolute configured path is trusted as-is (existence is checked by
 *   the caller so it can surface a clear error).
 * - A bare name found on PATH is returned as-is (relies on normal PATH
 *   resolution at spawn time).
 * - Otherwise falls back to common install directories cargo/rustup use.
 * - If nothing matches, returns the original name so the OS error message
 *   is at least the familiar one.
 */
function resolveBinary(configured: string, exeName: string): string {
    if (path.isAbsolute(configured)) {
        return configured;
    }
    if (existsOnPath(configured)) {
        return configured;
    }
    for (const dir of fallbackDirs()) {
        const candidate = path.join(dir, exeName);
        if (isExecutableFile(candidate)) {
            return candidate;
        }
    }
    return configured;
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    registerCommands(context);
    languageServerStatus = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
    languageServerStatus.text = '$(pulse) Spar';
    languageServerStatus.tooltip = 'Spar language server';
    languageServerStatus.command = 'spar.showLanguageServerVersion';
    languageServerStatus.show();
    context.subscriptions.push(languageServerStatus);
    registerColorSync(context);
    await startLanguageServer(context);
}

function getOrCreateLanguageServerOutputChannel(): vscode.LogOutputChannel {
    if (!languageServerChannel) {
        languageServerChannel = vscode.window.createOutputChannel('Spar Language Server', { log: true });
    }
    return languageServerChannel;
}

function resolveSparServerPath(): string {
    const config = vscode.workspace.getConfiguration('spar');
    const configuredPath = config.get<string>('serverPath') || 'spar-ls';
    return resolveBinary(configuredPath, 'spar-ls');
}

function stdlibEnvironment(): NodeJS.ProcessEnv | undefined {
    const root = vscode.workspace.getConfiguration('spar').get<string>('stdlibRoot')?.trim();
    return root ? { ...process.env, SPAR_STDLIB_ROOT: root } : undefined;
}

function execSpar(
    binary: string,
    args: string[],
    callback: (error: cp.ExecFileException | null, stdout: string, stderr: string) => void,
): void {
    const env = stdlibEnvironment();
    if (env) {
        cp.execFile(binary, args, { env }, callback);
    } else {
        cp.execFile(binary, args, callback);
    }
}

function probeLanguageServerVersion(serverPath: string): Promise<string | undefined> {
    return new Promise((resolve) => {
        cp.execFile(serverPath, ['--version'], (err, stdout, stderr) => {
            if (err) {
                resolve(undefined);
                return;
            }
            resolve((stdout.trim() || stderr.trim()) || undefined);
        });
    });
}

async function startLanguageServer(context: vscode.ExtensionContext): Promise<void> {
    const serverPath = resolveSparServerPath();
    const outputChannel = getOrCreateLanguageServerOutputChannel();
    outputChannel.appendLine(`Starting spar-ls: ${serverPath} (stdio)`);

    const serverVersion = await probeLanguageServerVersion(serverPath);
    if (serverVersion) {
        outputChannel.appendLine(`Detected ${serverVersion}`);
        const compatibility = checkServerCompatibility(parseServerVersion(serverVersion));
        if (!compatibility.ok) {
            void vscode.window.showWarningMessage(
                `Spar ${context.extension.packageJSON.version} needs spar-ls ${REQUIRED_SERVER.version} ` +
                `(${REQUIRED_SERVER.build}) for full IntelliSense: ${compatibility.reason}. ` +
                `Update with: cargo install --path spar-ls --force`,
                'Show Language Server Output',
            ).then((choice) => {
                if (choice === 'Show Language Server Output') {
                    showLanguageServerOutput();
                }
            });
        }
    }

    // TransportKind.stdio makes the client append `--stdio` itself.
    const serverOptions: ServerOptions = {
        run:   { command: serverPath, transport: TransportKind.stdio, options: { env: stdlibEnvironment() } },
        debug: { command: serverPath, transport: TransportKind.stdio, options: { env: stdlibEnvironment() } },
    };

    const clientOptions: LanguageClientOptions = {
        documentSelector: [{ scheme: 'file', language: 'spar' }, { scheme: 'untitled', language: 'spar' }],
        synchronize: {
            fileEvents: vscode.workspace.createFileSystemWatcher('**/*.spar'),
        },
        outputChannel,
        traceOutputChannel: outputChannel,
    };

    client = new LanguageClient(
        'spar',
        'Spar Language Server',
        serverOptions,
        clientOptions,
    );

    context.subscriptions.push(client);
    try {
        await client.start();
        if (languageServerStatus) {
            languageServerStatus.text = '$(check) Spar';
            languageServerStatus.tooltip = serverVersion
                ? `Spar language server: ${serverVersion}`
                : `Spar language server running: ${serverPath}`;
        }
    } catch (err) {
        client = undefined;
        if (languageServerStatus) {
            languageServerStatus.text = '$(error) Spar';
            languageServerStatus.tooltip = 'Spar language server failed to start';
        }
        await showServerStartError(serverPath, err);
    }
}

async function restartLanguageServer(context: vscode.ExtensionContext): Promise<void> {
    const channel = getOrCreateLanguageServerOutputChannel();
    channel.appendLine('Restarting Spar language server…');
    if (client) {
        try {
            await client.stop();
        } finally {
            client = undefined;
        }
    }
    await startLanguageServer(context);
}

async function showLanguageServerVersion(): Promise<void> {
    const serverPath = resolveSparServerPath();
    cp.execFile(serverPath, ['--version'], (err, stdout, stderr) => {
        if (err) {
            const notFound = (err as NodeJS.ErrnoException).code === 'ENOENT';
            vscode.window.showErrorMessage(
                notFound
                    ? `Couldn't run '${serverPath}'. Check spar.serverPath.`
                    : `spar-ls --version failed: ${stderr || err.message}`,
            );
            return;
        }
        const version = stdout.trim() || stderr.trim() || 'spar-ls version unavailable';
        vscode.window.showInformationMessage(version);
    });
}

function showLanguageServerOutput(): void {
    getOrCreateLanguageServerOutputChannel().show(true);
}

async function showServerStartError(serverPath: string, err: unknown): Promise<void> {
    const message = err instanceof Error ? err.message : String(err);
    const choice = await vscode.window.showErrorMessage(
        `Couldn't launch the Spar language server ('${serverPath}'): ${message}\n` +
        `It's not on PATH and wasn't found in common install locations (~/.cargo/bin, /usr/local/bin, ...).`,
        'Open Settings',
        'Locate spar-ls…'
    );

    if (choice === 'Open Settings') {
        await vscode.commands.executeCommand('workbench.action.openSettings', 'spar.serverPath');
    } else if (choice === 'Locate spar-ls…') {
        const picked = await vscode.window.showOpenDialog({
            title: 'Select the spar-ls executable',
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
        });
        if (picked && picked.length > 0) {
            await vscode.workspace
                .getConfiguration('spar')
                .update('serverPath', picked[0].fsPath, vscode.ConfigurationTarget.Global);
            const reload = await vscode.window.showInformationMessage(
                'spar.serverPath updated. Reload the window to restart the language server.',
                'Reload Window'
            );
            if (reload === 'Reload Window') {
                await vscode.commands.executeCommand('workbench.action.reloadWindow');
            }
        }
    }
}

export function registerCommands(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
        vscode.commands.registerCommand('spar.restartLanguageServer', async () => {
            await restartLanguageServer(context);
        }),
        vscode.commands.registerCommand('spar.showLanguageServerVersion', showLanguageServerVersion),
        vscode.commands.registerCommand('spar.showLanguageServerOutput', showLanguageServerOutput),
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('spar.formatDocument', async () => {
            if (vscode.window.activeTextEditor?.document.languageId !== 'spar') {
                vscode.window.showErrorMessage('Open a .spar file first.');
                return;
            }
            await vscode.commands.executeCommand('editor.action.formatDocument');
        }),
        vscode.commands.registerCommand('spar.checkFile', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || editor.document.languageId !== 'spar') {
                vscode.window.showErrorMessage('Open a .spar file first.');
                return;
            }
            if (editor.document.uri.scheme !== 'file' ||
                (editor.document.isDirty && !await editor.document.save())) {
                vscode.window.showErrorMessage('Save the .spar file before checking it.');
                return;
            }

            const filePath = editor.document.uri.fsPath;
            const channel = getOrCreateOutputChannel();
            channel.show(true);
            channel.appendLine(`\n── spar check: ${path.basename(filePath)} ──`);

            const sparPath = resolveSparCliPath();
            execSpar(sparPath, ['check', filePath], (err, stdout, stderr) => {
                if (err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
                    channel.appendLine(
                        `Couldn't run '${sparPath}': not found. Set 'spar.binaryPath' in settings, ` +
                        `or make sure 'spar' is on PATH.`
                    );
                    return;
                }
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
        vscode.commands.registerCommand('spar.execFile', async (target?: vscode.Uri | string) => {
            let document: vscode.TextDocument | undefined;
            if (target) {
                let uri: vscode.Uri;
                try {
                    uri = typeof target === 'string' ? vscode.Uri.parse(target) : target;
                } catch {
                    vscode.window.showErrorMessage('Invalid Spar file URI.');
                    return;
                }
                if (uri.scheme !== 'file') {
                    vscode.window.showErrorMessage('Save the .spar file before running it.');
                    return;
                }
                try {
                    document = await vscode.workspace.openTextDocument(uri);
                } catch (error) {
                    vscode.window.showErrorMessage(`Couldn't open the Spar file: ${String(error)}`);
                    return;
                }
            } else {
                document = vscode.window.activeTextEditor?.document;
            }
            if (!document || document.languageId !== 'spar' || document.uri.scheme !== 'file') {
                vscode.window.showErrorMessage('Open a .spar file first.');
                return;
            }
            if (document.isDirty && !await document.save()) {
                vscode.window.showErrorMessage('Save the .spar file before running it.');
                return;
            }

            const filePath = document.uri.fsPath;
            const channel = getOrCreateOutputChannel();
            channel.show(true);
            channel.appendLine(`\n── spar exec: ${path.basename(filePath)} ──`);

            const sparPath = resolveSparCliPath();
            execSpar(sparPath, ['exec', filePath], (err, stdout, stderr) => {
                if (stdout) channel.appendLine(stdout.trimEnd());
                if (stderr) channel.appendLine(stderr.trimEnd());
                if (err) {
                    const code = (err as NodeJS.ErrnoException).code;
                    channel.appendLine(
                        code === 'ENOENT'
                            ? `Couldn't run '${sparPath}': not found.`
                            : `Process exited with status ${code ?? 'error'}.`,
                    );
                } else {
                    channel.appendLine('Process exited successfully.');
                }
            });
        })
    );
}

function resolveSparCliPath(): string {
    const config = vscode.workspace.getConfiguration('spar');
    const configuredPath = config.get<string>('binaryPath') || 'spar';
    return resolveBinary(configuredPath, 'spar');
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
