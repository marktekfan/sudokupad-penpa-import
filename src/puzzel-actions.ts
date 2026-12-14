import { useAppState, type AppAction } from '@/stores/appState';
import { addSettingsToPuzzle, convertPuzzleIdToPuzzle, getSettingsFromURL, isFPuzzlesFormat, isSclFormat } from '@/puzzle-converter';
import { ConverterError } from '@/converter-error';
import { loadFPuzzle as SP_loadFPuzzle } from '@/sudokupad/fpuzzlesdecoder';
import { getMetadata } from '@/edit-metadata';
import stringifyPretty from 'json-stringify-pretty-compact';

let _lastActionSelection: AppAction | undefined;

export async function actionCreateURL(puzzleId: string) {
	const appState = useAppState();
	
	let newUrl = makeUrl(puzzleId);
	appState.outputUrl = newUrl;
}

export async function actionCreateShortURL(puzzleId: string) {
	const appState = useAppState();

	const response = await fetch("https://sudokupad.app/admin/createlink", {
		"body": "{\"puzzle\":\"" + puzzleId + "\"}",
		"method": "POST",
	}).then(x => x.json());

	if (response.result !== 'success' || !response.shortid) 
		throw new ConverterError('Failed to generate short URL');

	appState.outputUrl = makeUrl(response.shortid);
}

export async function actionEditMetadata(puzzleId: string) {
	const appState = useAppState();

	var puzzle = await convertPuzzleIdToPuzzle(puzzleId);
	// Always convert f-puzzles format to SCL format after metadata editing
	if (isFPuzzlesFormat(puzzle)) {
		puzzle = SP_loadFPuzzle.parseFPuzzle(puzzle);
	}
	if (!isSclFormat(puzzle)) {
		throw new ConverterError('Not a recognized puzzle format', 'warn');
	}

	const urlSettings = getSettingsFromURL(puzzleId);
	addSettingsToPuzzle(puzzle, urlSettings);

	const metadata = getMetadata(puzzle);
	appState.metadataState = {sourcePuzzle: puzzle, metadata, dialogVisible: true};
	appState.selectedAction = _lastActionSelection ?? 'open';
}

export async function actionConvertToJson(puzzleId: string) {
	const appState = useAppState();

	const prettyFormat = (obj: unknown) => stringifyPretty(obj, { maxLength: 150 });
	const puzzle = await convertPuzzleIdToPuzzle(puzzleId);
	if (!isSclFormat(puzzle) && !isFPuzzlesFormat(puzzle)) {
		throw new ConverterError('Not a recognized puzzle format', 'warn');
	}

	const urlSettings = getSettingsFromURL(puzzleId);
	addSettingsToPuzzle(puzzle, urlSettings);

	appState.input = prettyFormat(puzzle);
	appState.outputUrl = '';
	appState.selectedAction = _lastActionSelection ?? 'open';
}

export function makeUrl(puzzleId: string) : string {
	const appState = useAppState();
	const destination = appState.selectedTarget;
	if (destination.includes('?')) {
		puzzleId = puzzleId.replace('?', '&'); // Replace 2nd '?' with '&'
	}
	else {
		puzzleId = puzzleId.replace('&', '?'); // Replace 1st '&' with '?'
	}
	return destination + puzzleId;
}
