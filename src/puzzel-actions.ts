import { useAppState, type AppAction } from '@/stores/appState';
import { convertPuzzleIdToPuzzle, isFPuzzlesFormat, isSclFormat } from '@/puzzle-converter';
import { ConverterError } from '@/converter-error';
import { loadFPuzzle as SP_loadFPuzzle } from '@/sudokupad/fpuzzlesdecoder';
import { getMetadata } from '@/edit-metadata';
import stringifyPretty from 'json-stringify-pretty-compact';
import { addSettingsToPuzzle, getSettingsFromURLAndMetadata } from './puzzle-settings';
import type { SclPuzzle } from './sclpuzzle';

let _lastActionSelection: AppAction | undefined;

export async function actionCreateURL(puzzleId: string) {
	const appState = useAppState();

	let newUrl = makeUrl(puzzleId);
	appState.outputUrl = newUrl;
}

export async function actionCreateShortURL(puzzleId: string) {
	const appState = useAppState();

	const response = await fetch('https://sudokupad.app/admin/createlink', {
		body: '{"puzzle":"' + puzzleId + '"}',
		method: 'POST',
	}).then(x => x.json());

	if (response.result !== 'success' || !response.shortid) throw new ConverterError('Failed to generate short URL');

	appState.outputUrl = makeUrl(response.shortid);
}

export async function actionEditMetadata(puzzleId: string) {
	const puzzleraw = await convertPuzzleIdToPuzzle(puzzleId);

	let puzzle: SclPuzzle;
	// Always convert f-puzzles format to SCL format after metadata editing
	if (isFPuzzlesFormat(puzzleraw)) {
		puzzle = SP_loadFPuzzle.parseFPuzzle(puzzleraw) as SclPuzzle;
	}
	if (isSclFormat(puzzleraw)) {
		puzzle = puzzleraw;
	} else {
		throw new ConverterError('Not a recognized puzzle format', 'warn');
	}

	const metadata = getMetadata(puzzle);

	const appState = useAppState();
	appState.metadataState = { sourcePuzzle: puzzle, metadata, dialogVisible: true };
	appState.selectedAction = _lastActionSelection ?? 'open';
}

export async function actionConvertToJson(puzzleId: string) {
	const appState = useAppState();

	const prettyFormat = (obj: unknown) => stringifyPretty(obj, { maxLength: 150 });
	const puzzle = await convertPuzzleIdToPuzzle(puzzleId);
	if (!isSclFormat(puzzle) && !isFPuzzlesFormat(puzzle)) {
		throw new ConverterError('Not a recognized puzzle format', 'warn');
	}

	const puzzleSettings = getSettingsFromURLAndMetadata(puzzleId, puzzle);
	addSettingsToPuzzle(puzzle, puzzleSettings);

	appState.input = prettyFormat(puzzle);
	appState.outputUrl = '';
	appState.selectedAction = _lastActionSelection ?? 'open';
}

export function makeUrl(puzzleId: string): string {
	const appState = useAppState();
	const destination = appState.selectedTarget;
	if (destination.includes('?')) {
		puzzleId = puzzleId.replace('?', '&'); // Replace 2nd '?' with '&'
	} else {
		if (!puzzleId.includes('?')) {
			puzzleId = puzzleId.replace('&', '?'); // Replace 1st '&' with '?'
		}
	}
	return destination + puzzleId;
}
