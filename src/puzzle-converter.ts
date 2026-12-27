import { loadFPuzzle as SP_loadFPuzzle } from './sudokupad/fpuzzlesdecoder';
import { PuzzleZipper as SP_PuzzleZipper } from './sudokupad/puzzlezipper';
import { PuzzleLoader as SP_PuzzleLoader } from './sudokupad/puzzleloader';
import { PenpaToSclConverter } from './penpa-converter/penpa-to-scl';
import { PenpaLoader } from './penpa/penpa-loader';
import { SclPuzzle } from './sclpuzzle';
import { expandTinyUrlAsync } from './tinyurl';
import { ConverterError } from './converter-error';
import { type FlagValues } from './converter-flags';
import { fpuzHasDynamicFog, convertDynamicFog } from './foglink-feature';
import { convertMetadata } from './edit-metadata';
import { gtag } from './gtag';
import { reducePuzzleData } from './puzzle-reduce';
import {
	addSettingsToPuzzle,
	addSettingsToPuzzleId,
	copySettings,
	getSettingsFromURLAndMetadata,
	settingsToOptions,
	takePuzzleSettings,
} from './puzzle-settings';

const reFpuzzlesUrl = /^\s*(http[s]?:\/\/)?([a-z]+\.)?f-puzzles.com\/.*\?load=(?<fpuzzleid>[^&]+)/;
const reSudokuPadUrl = /^\s*(?<puzzleid>sudokupad:\/\/puzzle\/(.+))/;
const reCtc = /(?:^\s*(http[s]?:\/\/)?(app.crackingthecryptic.com|([a-z]+\.)?sudokupad.app))(?:\/sudoku(?:\.html)?)?\/?(?:\?puzzleid=)?(?<puzzleid>.+)/;

const reFPuzPrefix = /^(fpuz(?:zles)?)(.*)/;
const stripFPuzPrefix = (fpuzzle: string) => fpuzzle.replace(reFPuzPrefix, '$2');

function saveZip(puzzle: SclPuzzle | string) {
	if (typeof puzzle !== 'string') {
		puzzle = JSON.stringify(puzzle);
	}
	try {
		const { zip } = SP_PuzzleZipper;
		return zip(puzzle);
	} catch {
		// In case of 'Prop mapping collission' due to manual metadata edits, just return the original puzzle
		return puzzle;
	}
}

function encodeSCLPuzzle(puzzle: SclPuzzle | string, settings?: Dictionary) {
	return addSettingsToPuzzleId('scl' + SP_loadFPuzzle.compressPuzzle(saveZip(puzzle)), settings);
}

export function puzzleToPuzzleId(puzzle: any): string {
	// scl content
	if (isSclFormat(puzzle)) {
		const sclPuzzle = puzzle as SclPuzzle;
		const settings = takePuzzleSettings(sclPuzzle);
		return encodeSCLPuzzle(sclPuzzle, settings);
	}

	// f-puzzles content
	if (isFPuzzlesFormat(puzzle)) {
		const settings = takePuzzleSettings(puzzle);
		const puzzleId = 'fpuzzles' + SP_loadFPuzzle.compressPuzzle(JSON.stringify(puzzle));
		return addSettingsToPuzzleId(puzzleId, settings);
	}

	throw new ConverterError('Not a SudokuPad or f-puzzles JSON puzzle format');
}

function stripURLOptions(rawPuzzleId: string) {
	let puzzleId = rawPuzzleId;
	puzzleId = puzzleId.split('?')[0];
	puzzleId = puzzleId.split('&')[0];
	return puzzleId;
}

export function isSclFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.id && puzzle.cells ? true : false;
}

export function isFPuzzlesFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.size && puzzle.grid ? true : false;
}

export async function convertInputToPuzzleId(inputOrUrl: string, flags: FlagValues) {
	//
	// JSON format, should be scl or f-puzzles content
	//
	if (inputOrUrl.includes('{')) {
		// Remove leading and trailing whitespace and quotes from the JSON string
		const json = inputOrUrl.replace(/^[\s'"]+/, '').replace(/[\s'"]+$/, '');
		const { unzip } = SP_PuzzleZipper;

		try {
			let puzzle = {} as SclPuzzle;
			try {
				puzzle = JSON.parse(json);
			} catch {
				puzzle = JSON.parse(unzip(json));
			}
			gtag('event', 'convert_json');

			if (isFPuzzlesFormat(puzzle) && flags?.fpuzzles2scl) {
				puzzle = SP_loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
			}
			_convertPuzzleData(puzzle, flags);
			return puzzleToPuzzleId(puzzle);
		} catch (ex: any) {
			throw new ConverterError(ex.message);
		}
	}

	const input = await expandTinyUrlAsync(inputOrUrl.trim());
	if (!input) throw new ConverterError('empty puzzle id');

	//
	// Penpa+ url format
	//
	if (PenpaLoader.isPenpaUrl(input)) {
		const sclPuzzle = new PenpaToSclConverter(flags).convertPenpaToScl(input);
		if (!sclPuzzle) throw new ConverterError('Unexpected error occured during Penpa conversion. Please contact MarkTekfan');

		_convertPuzzleData(sclPuzzle, flags);

		const settings = takePuzzleSettings(sclPuzzle);
		gtag('event', 'convert_penpa', { settings: settingsToOptions(settings) });
		return encodeSCLPuzzle(sclPuzzle, settings);
	}

	//
	// f-puzzles url format
	//
	if (reFpuzzlesUrl.test(input)) {
		const { fpuzzleid } = input.match(reFpuzzlesUrl)!.groups!;

		// force convert to scl
		if (flags.fpuzzles2scl || (flags.foglink && fpuzHasDynamicFog(fpuzzleid))) {
			const sclPuzzle = SP_loadFPuzzle.parseFPuzzle(fpuzzleid) as SclPuzzle;

			_convertPuzzleData(sclPuzzle, flags);

			const settings = takePuzzleSettings(sclPuzzle);
			gtag('event', 'convert_fpuzzles');
			return encodeSCLPuzzle(sclPuzzle, settings);
		}

		gtag('event', 'convert_fpuzzles');
		return 'fpuzzles' + fpuzzleid;
	}

	//
	// sudokupad link format
	//
	if (reSudokuPadUrl.test(input)) {
		const { puzzleid: rawPuzzleId } = input.match(reSudokuPadUrl)!.groups!;
		return await _convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	//
	// sudokupad.app url format
	//
	if (reCtc.test(input)) {
		const { puzzleid: rawPuzzleId } = input.match(reCtc)!.groups!;
		return await _convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	//
	// raw puzzle id
	//
	if (SP_PuzzleLoader.getPuzzleFormat(input)) {
		const rawPuzzleId = input;
		return await _convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	//
	// not a URL, probably a naked short ID
	//
	if (!/[:]/.test(input) && input.length < 100) {
		return input;
	}

	throw new ConverterError('Not a SudokuPad, f-puzzles or Penpa URL');
}

export async function convertPuzzleIdToPuzzle(rawPuzzleId: string, fpuzzles2scl: boolean) {
	const { isRemotePuzzleId: SP_isRemotePuzzleId, parsePuzzleData: SP_parsePuzzleData, fetchPuzzle: SP_fetchPuzzle } = SP_PuzzleLoader;

	let puzzleId = stripURLOptions(rawPuzzleId);

	//
	// Resolve short puzzleid
	//
	if (SP_isRemotePuzzleId(puzzleId)) {
		try {
			// expand short puzzleid
			puzzleId = await SP_fetchPuzzle(puzzleId);
			if (!puzzleId || SP_isRemotePuzzleId(puzzleId)) {
				throw new ConverterError('Short puzzle ID not found');
			}
		} catch (err) {
			console.error('Error while fetching short id in convertPuzzleIdToPuzzle:', err);
			throw new ConverterError('Short puzzle ID not found');
		}
	}

	//
	// Force conversion from f-puzzle to scl
	//
	if (reFPuzPrefix.test(puzzleId) && !fpuzzles2scl) {
		try {
			let decodedUrl = SP_loadFPuzzle.saveDecodeURIComponent(stripFPuzPrefix(puzzleId));
			return JSON.parse(SP_loadFPuzzle.decompressPuzzle(decodedUrl)!);
		} catch (err) {
			console.error('Error while decoding f-puzzles in convertPuzzleIdToPuzzle:', err);
			throw new ConverterError('Error while decoding F-Puzzle format');
		}
	}

	//
	// Parse with generic SudokuPad parser
	//
	return (await SP_parsePuzzleData(puzzleId)) as SclPuzzle;
}

async function _convertPuzzleIdToPuzzleId(rawPuzzleId: string, flags: FlagValues): Promise<string> {
	//
	// Extract explicit puzzleid
	//
	const posPuzzelid = rawPuzzleId.indexOf('?puzzleid=');
	if (posPuzzelid >= 0) {
		rawPuzzleId = rawPuzzleId.slice(posPuzzelid + '?puzzleid='.length);
	}

	const settings = getSettingsFromURLAndMetadata(rawPuzzleId, {} as any);
	let puzzleId = stripURLOptions(rawPuzzleId);

	try {
		let puzzle = await convertPuzzleIdToPuzzle(puzzleId, flags.fpuzzles2scl);
		let anyUpdate = false;

		anyUpdate ||= isSclFormat(puzzle) && reFPuzPrefix.test(puzzleId); // sclpuzzle was converted from f-puzzle
		anyUpdate ||= _convertPuzzleData(puzzle, flags, settings);

		if (!anyUpdate) {
			return rawPuzzleId; // No changes, return original puzzleId
		}

		const allsettings = takePuzzleSettings(puzzle);
		copySettings(allsettings, settings); // Overrule puzzle settings with url settings

		const newPuzzleId = puzzleToPuzzleId(puzzle);
		return addSettingsToPuzzleId(newPuzzleId, allsettings);
	} catch (err: any) {
		console.error('Error occured in _convertPuzzleIdToPuzzleId:', err.message);
		gtag('event', 'convert_error', { error: err.message });

		return rawPuzzleId; // Return original puzzleId when an error occured
	}
}

function _convertPuzzleData(puzzle: any, flags: FlagValues, urlSettings?: Dictionary<string>): boolean {
	var anyUpdate = false;

	//
	// Convert legacy dynamic fog to triggereffect
	//
	if (flags.foglink) {
		anyUpdate ||= convertDynamicFog(puzzle);
	}

	//
	// Convert metadata cages to metadata
	//
	if (flags.metadata) {
		// Convert only when scl format
		if (isSclFormat(puzzle)) {
			anyUpdate ||= convertMetadata(puzzle);
		}
	}

	//
	// Replace metadata.settings with urlSettings
	//
	if (flags.metadata || puzzle.metadata) {
		if (isSclFormat(puzzle) && Object.keys(urlSettings ?? {}).length > 0) {
			const metadataSettings = {} as Dictionary<string>;
			for (let key in urlSettings) {
				let value = urlSettings[key];
				if (metadataSettings[key] !== value) {
					metadataSettings[key] = value;
					anyUpdate = true;
				}
			}
			puzzle.metadata ??= {};
			puzzle.metadata.settings = metadataSettings;
		}
	}

	//
	// Remove redundant properties and compress SVG path data
	//
	if (flags.reducedata) {
		anyUpdate ||= reducePuzzleData(puzzle);
	}

	return anyUpdate;
}

export async function convertInputToPuzzle(inputOrUrl: string, flags: FlagValues) {
	// if (inputOrUrl.includes('{')) {
	// 	// Remove leading and trailing whitespace and quotes from the JSON string
	// 	const json = inputOrUrl.replace(/^[\s'"]+/, '').replace(/[\s'"]+$/, '');
	// 	try {
	// 		let puzzle = JSON.parse(json);
	// 		if (isFPuzzlesFormat(puzzle) && flags?.fpuzzles2scl) {
	// 			puzzle = SP_loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
	// 		}
	// 		_convertPuzzleData(puzzle, flags);
	// 		return puzzle;
	// 	} catch (ex: any) {
	// 		throw new ConverterError(ex.message);
	// 	}
	// }

	const puzzleId = await convertInputToPuzzleId(inputOrUrl, flags);
	if (!puzzleId) {
		throw new ConverterError('Not a recognized puzzle URL');
	}

	const puzzle = await convertPuzzleIdToPuzzle(puzzleId, false); // Don't convert f-puzzle to scl
	if (!isSclFormat(puzzle) && !isFPuzzlesFormat(puzzle)) {
		throw new ConverterError('Not a recognized puzzle format', 'warn');
	}

	_convertPuzzleData(puzzle, flags);

	const puzzleSettings = getSettingsFromURLAndMetadata(puzzleId, puzzle);
	addSettingsToPuzzle(puzzle, puzzleSettings);

	return puzzle;
}
