import * as vscode from 'vscode';
import { execFile } from 'child_process';

const soundRoot = 'C:\\Users\\swevi\\Hobby\\Programming sound effects\\InUse\\';

const soundPaths = {
	comment: `${soundRoot}Comment.wav`,
	function: `${soundRoot}Function.wav`,
	curlyLeft: `${soundRoot}CurlyLeft.wav`,
	curlyRight: `${soundRoot}CurlyRight.wav`,
	save: `${soundRoot}Save.wav`,
	semi: `${soundRoot}Semi.wav`
};

let soundsEnabled = true;
let isInternalEdit = false;

function playWavWithPowerShell(filePath: string): void {
	if (!soundsEnabled) {
		return;
	}

	const escapedPath = filePath.replace(/'/g, "''");

	const script = `
Add-Type -AssemblyName System.Media
$player = New-Object System.Media.SoundPlayer '${escapedPath}'
$player.PlaySync()
`.trim();

	execFile(
		'powershell.exe',
		['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
		(error, stdout, stderr) => {
			if (error) {
				console.error('Failed to play sound via PowerShell:', error);
				console.error('PowerShell stderr:', stderr);
				vscode.window.showErrorMessage(`Failed to play sound: ${error.message}`);
				return;
			}

			if (stderr && stderr.trim().length > 0) {
				console.error('PowerShell stderr:', stderr);
			}

			if (stdout && stdout.trim().length > 0) {
				console.log('PowerShell stdout:', stdout);
			}
		}
	);
}

async function removeTypedCommand(editor: vscode.TextEditor, commandText: string): Promise<void> {
	const position = editor.selection.active;
	const lineText = editor.document.lineAt(position.line).text;

	if (!lineText.endsWith(commandText)) {
		return;
	}

	const startChar = lineText.length - commandText.length;
	const range = new vscode.Range(position.line, startChar, position.line, lineText.length);

	isInternalEdit = true;

	try {
		await editor.edit((editBuilder) => {
			editBuilder.delete(range);
		});
	} finally {
		setTimeout(() => {
			isInternalEdit = false;
		}, 50);
	}
}

export function activate(context: vscode.ExtensionContext) {
	vscode.window.showInformationMessage('coding-sfx activated!');

	const textChangeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
		if (isInternalEdit) {
			return;
		}

		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const change = event.contentChanges[0];
		if (!change || !change.text) {
			return;
		}

		const line = editor.document.lineAt(editor.selection.active.line).text;

		// Secret commands
		if (line.endsWith('SOUNDOFF')) {
			soundsEnabled = false;
			void removeTypedCommand(editor, 'SOUNDOFF');
			vscode.window.showInformationMessage('Coding SFX muted');
			return;
		}

		if (line.endsWith('SOUNDON')) {
			soundsEnabled = true;
			void removeTypedCommand(editor, 'SOUNDON');
			vscode.window.showInformationMessage('Coding SFX enabled');
			return;
		}

		// Comment trigger
		if (line.endsWith('//')) {
			playWavWithPowerShell(soundPaths.comment);
			return;
		}

		// Function trigger via ()
		if (line.endsWith('()')) {
			playWavWithPowerShell(soundPaths.function);
			return;
		}

		// Function trigger via =>
		if (line.endsWith('=>')) {
			playWavWithPowerShell(soundPaths.function);
			return;
		}

		// Single-character triggers
		if (change.text === '{') {
			playWavWithPowerShell(soundPaths.curlyLeft);
			return;
		}

		if (change.text === '}') {
			playWavWithPowerShell(soundPaths.curlyRight);
			return;
		}

		if (change.text === ';') {
			playWavWithPowerShell(soundPaths.semi);
			return;
		}
	});

	const saveDisposable = vscode.workspace.onDidSaveTextDocument(() => {
		playWavWithPowerShell(soundPaths.save);
	});

	context.subscriptions.push(textChangeDisposable, saveDisposable);
}

export function deactivate() {}