import stringifyPretty from 'json-stringify-pretty-compact';
import { useAppState } from './stores/appState';
import { convertInputToPuzzle, puzzleToPuzzleId } from './puzzle-converter';
import { makeUrl } from './puzzel-actions';
import { ConverterFlags, type FlagName } from './converter-flags';
import { AppVersion } from './appversion';
import { gtag } from './gtag';

type PuzzleTransformer = (json: Dictionary) => Dictionary | undefined;

export function mountApi() {
	const app = (window as any).app;

	app.transformJSON = transformJSON;
	app.transformURL = transformURL;

	console.log(
		`* =============================
* ${AppVersion.name} v${AppVersion.version} by MarkTekfan
*
* console api:  (Experimental: This API may be changed or removed in the future.)
* await app.transformJSON(MyTransformer) // Convert UI input to JSON and transform puzzle
* await app.transformURL(MyTransformer) // Convert UI input to URL and transform puzzle
*
* await app.transformJSON(inputText, MyTransformer) // Convert inputText to JSON and transform puzzle
* await app.transformURL(inputText, MyTransformer) // Convert inputText to URL and transform puzzle
* 
* await app.transformJSON() // Both inputText and transform function are optional
*
* Example: 
* await app.transformJSON('scf1', puzzle => {puzzle['tag'] = 'me'})
* =============================`,
	);
}

function transformPuzzle(puzzle: Dictionary, tr: PuzzleTransformer): Dictionary {
	if (typeof tr !== 'function') return puzzle;

	const result = tr(puzzle);
	if (!result) return puzzle;

	if (typeof result !== 'object') return puzzle;

	return result;
}

async function transformJSON(arg1: any, arg2: any) {
	const appState = useAppState();
	const converterFlags = new ConverterFlags();
	converterFlags.setFlagValues(appState.selectedFlags as FlagName[]);
	// converterFlags.setValue('fpuzzles2scl', true);

	const tr: PuzzleTransformer = typeof arg1 === 'function' ? arg1 : typeof arg2 === 'function' ? arg2 : undefined;
	const input = typeof arg1 === 'string' ? arg1 : appState.input;

	const puzzle = await convertInputToPuzzle(input, converterFlags.getFlagValues());
	const result = transformPuzzle(puzzle, tr);

	const prettyFormat = (obj: unknown) => stringifyPretty(obj, { maxLength: 150 });
	appState.input = prettyFormat(result);

	gtag('event', 'transformJSON');

	return puzzle;
}

async function transformURL(arg1: any, arg2: any) {
	const appState = useAppState();
	const converterFlags = new ConverterFlags();
	converterFlags.setFlagValues(appState.selectedFlags as FlagName[]);
	// converterFlags.setValue('fpuzzles2scl', true);

	const tr: PuzzleTransformer = typeof arg1 === 'function' ? arg1 : typeof arg2 === 'function' ? arg2 : undefined;
	const input = typeof arg1 === 'string' ? arg1 : appState.input;

	const puzzle = await convertInputToPuzzle(input, converterFlags.getFlagValues());
	const result = transformPuzzle(puzzle, tr);
	const puzzleId = puzzleToPuzzleId(result);

	let newUrl = makeUrl(puzzleId);
	appState.outputUrl = newUrl;

	gtag('event', 'transformURL');

	return newUrl;
}
