import * as vscode from 'vscode';
import { execFile } from 'child_process';

const soundRoot = 'C:\\Users\\swevi\\Hobby\\Programming sound effects\\InUse\\';

const soundPaths = {
	comment: `${soundRoot}Comment.wav`,
	function: `${soundRoot}Function.wav`,
	curlyLeft: `${soundRoot}CurlyLeft.wav`,
	curlyRight: `${soundRoot}CurlyRight.wav`,
	save: `${soundRoot}Save.wav`,
	semi: `${soundRoot}Semi.wav`,
	startup: `${soundRoot}Startup.wav`
};

type FeatureState = {
	soundEnabled: boolean;
	glitchEnabled: boolean;
	ambientEnabled: boolean;
	glowEnabled: boolean;
	commentPulseEnabled: boolean;
	bracketModeEnabled: boolean;
	watcherEnabled: boolean;
	heartbeatEnabled: boolean;
};

type FeatureKey = keyof FeatureState;

type ToggleCommandDefinition = {
	command: string;
	feature: FeatureKey;
	value: boolean;
	message: string;
};

type VolumeCommandDefinition = {
	command: string;
	volume: number;
	message: string;
};

const featureState: FeatureState = {
	soundEnabled: true,
	glitchEnabled: false,
	ambientEnabled: false,
	glowEnabled: false,
	commentPulseEnabled: false,
	bracketModeEnabled: false,
	watcherEnabled: false,
	heartbeatEnabled: false
};

const toggleCommands: ToggleCommandDefinition[] = [
	{ command: 'SOUNDON', feature: 'soundEnabled', value: true, message: 'Coding SFX enabled' },
	{ command: 'SOUNDOFF', feature: 'soundEnabled', value: false, message: 'Coding SFX muted' },

	{ command: 'GLITCHON', feature: 'glitchEnabled', value: true, message: 'Glitch mode enabled' },
	{ command: 'GLITCHOFF', feature: 'glitchEnabled', value: false, message: 'Glitch mode disabled' },

	{ command: 'AMBON', feature: 'ambientEnabled', value: true, message: 'Ambient mode enabled' },
	{ command: 'AMBOFF', feature: 'ambientEnabled', value: false, message: 'Ambient mode disabled' },

	{ command: 'GLOWON', feature: 'glowEnabled', value: true, message: 'Glow mode enabled' },
	{ command: 'GLOWOFF', feature: 'glowEnabled', value: false, message: 'Glow mode disabled' },

	{ command: 'COMMENTON', feature: 'commentPulseEnabled', value: true, message: 'Comment pulse enabled' },
	{ command: 'COMMENTOFF', feature: 'commentPulseEnabled', value: false, message: 'Comment pulse disabled' },

	{ command: 'BRACKON', feature: 'bracketModeEnabled', value: true, message: 'Bracket mode enabled' },
	{ command: 'BRACKOFF', feature: 'bracketModeEnabled', value: false, message: 'Bracket mode disabled' },

	{ command: 'WATCHON', feature: 'watcherEnabled', value: true, message: 'Watcher mode enabled' },
	{ command: 'WATCHOFF', feature: 'watcherEnabled', value: false, message: 'Watcher mode disabled' },

	{ command: 'HEARTON', feature: 'heartbeatEnabled', value: true, message: 'Heartbeat mode enabled' },
	{ command: 'HEARTOFF', feature: 'heartbeatEnabled', value: false, message: 'Heartbeat mode disabled' }
];

const volumeCommands: VolumeCommandDefinition[] = [
	{ command: 'VOL100%', volume: 100, message: 'Coding SFX volume set to 100%' },
	{ command: 'VOL75%', volume: 75, message: 'Coding SFX volume set to 75%' },
	{ command: 'VOL50%', volume: 50, message: 'Coding SFX volume set to 50%' },
	{ command: 'VOL25%', volume: 25, message: 'Coding SFX volume set to 25%' }
];

function showCommandList(): void {
	const toggleList = toggleCommands.map(c => c.command).join(', ');
	const volumeList = volumeCommands.map(c => c.command).join(', ');

	const message = `Commands:\n\nToggles:\n${toggleList}\n\nVolume:\n${volumeList}\n\nOther:\nLISTCOMMANDS`;

	vscode.window.showInformationMessage(message, { modal: true });
}


let isInternalEdit = false;
let soundVolume = 100;

function playWavWithPowerShell(filePath: string): void {
	if (!featureState.soundEnabled) {
		return;
	}

	const escapedPath = filePath.replace(/'/g, "''");

	const script = `
Add-Type -AssemblyName PresentationCore

$path = '${escapedPath}'
$volume = ${soundVolume} / 100.0

$player = New-Object System.Windows.Media.MediaPlayer
$player.Open([Uri]::new($path))
$player.Volume = $volume
$player.Play()

$waitCount = 0
while (-not $player.NaturalDuration.HasTimeSpan -and $waitCount -lt 40) {
	Start-Sleep -Milliseconds 50
	$waitCount++
}

if ($player.NaturalDuration.HasTimeSpan) {
	$durationMs = [int]$player.NaturalDuration.TimeSpan.TotalMilliseconds
	Start-Sleep -Milliseconds ($durationMs + 50)
}
else {
	Start-Sleep -Milliseconds 1000
}

$player.Stop()
$player.Close()
`.trim();

	execFile(
		'powershell.exe',
		['-STA', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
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

function findToggleCommand(lineText: string): ToggleCommandDefinition | undefined {
	return toggleCommands.find((definition) => lineText.endsWith(definition.command));
}

function findVolumeCommand(lineText: string): VolumeCommandDefinition | undefined {
	return volumeCommands.find((definition) => lineText.endsWith(definition.command));
}

async function applyToggleCommand(editor: vscode.TextEditor, definition: ToggleCommandDefinition): Promise<void> {
	featureState[definition.feature] = definition.value;
	await removeTypedCommand(editor, definition.command);
	vscode.window.showInformationMessage(definition.message);
}

async function applyVolumeCommand(editor: vscode.TextEditor, definition: VolumeCommandDefinition): Promise<void> {
	soundVolume = definition.volume;
	await removeTypedCommand(editor, definition.command);
	vscode.window.showInformationMessage(definition.message);
}

async function handleTypedCommands(editor: vscode.TextEditor, lineText: string): Promise<boolean> {
	if (lineText.endsWith('LISTCOMMANDS')) {
		await removeTypedCommand(editor, 'LISTCOMMANDS');
		showCommandList();
		return true;
	}

	const toggleCommand = findToggleCommand(lineText);
	if (toggleCommand) {
		await applyToggleCommand(editor, toggleCommand);
		return true;
	}

	const volumeCommand = findVolumeCommand(lineText);
	if (volumeCommand) {
		await applyVolumeCommand(editor, volumeCommand);
		return true;
	}

	return false;
}

function handleSoundTriggers(lineText: string, changeText: string): void {
	if (lineText.endsWith('//')) {
		playWavWithPowerShell(soundPaths.comment);
		return;
	}

	if (lineText.endsWith('()')) {
		playWavWithPowerShell(soundPaths.function);
		return;
	}

	if (lineText.endsWith('=>')) {
		playWavWithPowerShell(soundPaths.function);
		return;
	}

	if (changeText === '{') {
		playWavWithPowerShell(soundPaths.curlyLeft);
		return;
	}

	if (changeText === '}') {
		playWavWithPowerShell(soundPaths.curlyRight);
		return;
	}

	if (changeText === ';') {
		playWavWithPowerShell(soundPaths.semi);
		return;
	}
}

function handleSaveEvent(): void {
	playWavWithPowerShell(soundPaths.save);
}

export function activate(context: vscode.ExtensionContext) {
	vscode.window.showInformationMessage('coding-sfx activated!');

	setTimeout(() => {
		playWavWithPowerShell(soundPaths.startup);
	}, 200);

	const textChangeDisposable = vscode.workspace.onDidChangeTextDocument(async (event) => {
		if (isInternalEdit) {
			return;
		}

		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		if (event.document !== editor.document) {
			return;
		}

		const change = event.contentChanges[0];
		if (!change || !change.text) {
			return;
		}

		const lineText = editor.document.lineAt(editor.selection.active.line).text;
		const commandHandled = await handleTypedCommands(editor, lineText);

		if (commandHandled) {
			return;
		}

		handleSoundTriggers(lineText, change.text);
	});

	const saveDisposable = vscode.workspace.onDidSaveTextDocument((document) => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		if (document !== editor.document) {
			return;
		}

		handleSaveEvent();
	});

	context.subscriptions.push(textChangeDisposable, saveDisposable);
}

export function deactivate() {}