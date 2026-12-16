import type { SclPuzzle } from './sclpuzzle';

export function settingsToOptions(settings?: Dictionary): string {
	return Object.entries(settings || {})
		.map(([k, v]) => `setting-${k}=${v}`)
		.join('&');
}

export function addSettingsToPuzzleId(puzzleId: string, settings?: Dictionary) {
	const options = settingsToOptions(settings);
	return puzzleId + (options ? '?' + options : '');
}

export function setPuzzleSetting(puzzle: SclPuzzle, setting: string, value: string | number) {
	puzzle.metadata ??= {};
	puzzle.metadata.settings ??= {};
	const metadataSettings = puzzle.metadata.settings as Dictionary<string>;
	metadataSettings[setting] = String(value);
}

function setPuzzleTempSetting(puzzle: SclPuzzle, setting: string, value: string | number) {
	puzzle._settings ??= {};
	puzzle._settings[setting] = String(value);
}

export function copySettings(target: Dictionary<string>, source?: Dictionary) {
	if (!source) return;

	Object.keys(source).forEach(function (k) {
		if (source.hasOwnProperty(k)) {
			const value = source[k];
			if (typeof value === 'string' || typeof value === 'number') {
				target[k] = String(value);
			}
		}
	});
}

export function takePuzzleSettings(puzzle: SclPuzzle | any) {
	const settings = {} as Dictionary<string>;

	copySettings(settings, puzzle.metadata?.settings as Dictionary);
	copySettings(settings, puzzle._settings as Dictionary);

	delete puzzle._settings;
	return settings;
}

export function getSettingsFromURLAndMetadata(puzzleId: string, puzzle: SclPuzzle): Dictionary<string> {
	const settings: Dictionary<string> = {};

	copySettings(settings, puzzle.metadata?.settings as Dictionary);

	const posQmk = puzzleId.indexOf('?');
	const posAmp = puzzleId.indexOf('&');
	if (posQmk === -1 && posAmp >= 0) {
		puzzleId = puzzleId.slice(0, posAmp - 1) + '?' + puzzleId.slice(posAmp + 1);
	}

	const url = new URL(puzzleId, 'https://sudokupad.app');
	url.searchParams.forEach((value, key) => {
		if (key.startsWith('setting-')) {
			settings[key.substring('setting-'.length)] = value;
		}
	});
	return settings;
}

export function addSettingsToPuzzle(puzzle: SclPuzzle, settings: Record<string, string>) {
	for (const key in settings) {
		if (settings.hasOwnProperty(key)) {
			const value = settings[key];
			if (puzzle.metadata?.settings) {
				setPuzzleSetting(puzzle, key, value);
			} else {
				setPuzzleTempSetting(puzzle, key, value);
			}
		}
	}
}
