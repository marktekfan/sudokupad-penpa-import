import { loadFPuzzle as SP_loadFPuzzle } from './sudokupad/fpuzzlesdecoder';
import { PuzzleZipper as SP_PuzzleZipper } from './sudokupad/puzzlezipper';
import { PuzzleLoader as SP_PuzzleLoader } from './sudokupad/puzzleloader';
import { PenpaToSclConverter } from './penpa-to-scl';
import { PenpaLoader } from './penpa-loader/penpa-loader';
import { SclPuzzle } from './sclpuzzle';
import { expandTinyUrlAsync } from './tinyurl';
import { ConverterError } from './converter-error';
import { type FlagValues } from './converter-flags';
import { fpuzHasDynamicFog, convertDynamicFog } from './foglink-feature';
import { convertMetadata } from './edit-metadata';
import { gtag } from './gtag';
import { reducePuzzleData } from './puzzle-reduce';
import { copySettings, getSettingsFromURLAndMetadata, takePuzzleSettings } from './puzzle-settings';

const reFpuzzlesUrl = /^\s*(http[s]?:\/\/)?([a-z]+\.)?f-puzzles.com\/.*\?load=(?<fpuzzleid>[^&]+)/;
const reSudokuPadUrl = /^\s*(?<puzzleid>sudokupad:\/\/puzzle\/(.+))/;
const reCtc = /(?:^\s*(http[s]?:\/\/)?(app.crackingthecryptic.com|([a-z]+\.)?sudokupad.app))(?:\/sudoku(?:\.html)?)?\/?(?:\?puzzleid=)?(?<puzzleid>.+)/;

const reFPuzPrefix = /^(fpuz(?:zles)?)(.*)/;
const stripFPuzPrefix = (fpuzzle: string) => fpuzzle.replace(reFPuzPrefix, '$2');

function settingsToOptions(settings?: Dictionary): string {
	return Object.entries(settings || {})
		.map(([k, v]) => `setting-${k}=${v}`)
		.join('&');
}

function addSettingsToPuzzleId(puzzleId: string, settings?: Dictionary) {
	const options = settingsToOptions(settings);
	return puzzleId + (options ? '?' + options : '');
}

function encodeSCLPuz(puzzle: SclPuzzle | string, settings?: Dictionary) {
	const { zip } = SP_PuzzleZipper;
	return addSettingsToPuzzleId('scl' + SP_loadFPuzzle.compressPuzzle(zip(puzzle)), settings);
}

export function isSclFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.id && puzzle.cells ? true : false;
}

export function isFPuzzlesFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.size && puzzle.grid ? true : false;
}

export async function convertInputToPuzzleId(inputOrUrl: string, flags: FlagValues) {
	// JSON format, should be scl or f-puzzles content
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

			if (isFPuzzlesFormat(puzzle)) {
				if (flags?.fpuzzles2scl) {
					puzzle = SP_loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
				}
			}

			gtag('event', 'convert_json');
			convertPuzzleData(puzzle, flags);
			return PuzzleToPuzzleId(puzzle, flags);
		} catch (ex: any) {
			throw new ConverterError(ex.message);
		}
	}

	const input = await expandTinyUrlAsync(inputOrUrl.trim());
	if (!input) throw new ConverterError('empty puzzle id');

	// Penpa+ url format
	if (PenpaLoader.isPenpaUrl(input)) {
		const sclPuzzle = new PenpaToSclConverter(flags).convertPenpaToScl(input);
		if (!sclPuzzle) throw new ConverterError('Unexpected error occured during Penpa conversion. Please contact MarkTekfan');

		convertPuzzleData(sclPuzzle, flags);

		const settings = takePuzzleSettings(sclPuzzle);

		gtag('event', 'convert_penpa', { settings: settingsToOptions(settings) });
		return encodeSCLPuz(sclPuzzle, settings);
	}

	// f-puzzles url format
	if (reFpuzzlesUrl.test(input)) {
		const { fpuzzleid } = input.match(reFpuzzlesUrl)!.groups!;
		if (flags.fpuzzles2scl || (flags.foglink && fpuzHasDynamicFog(fpuzzleid))) {
			const sclPuzzle = SP_loadFPuzzle.parseFPuzzle(fpuzzleid) as SclPuzzle;

			convertPuzzleData(sclPuzzle, flags);

			const settings = takePuzzleSettings(sclPuzzle);

			gtag('event', 'convert_fpuzzles', { settings: settingsToOptions(settings) });
			return encodeSCLPuz(sclPuzzle, settings);
		} else {
			gtag('event', 'convert_fpuzzles');
			return 'fpuzzles' + fpuzzleid;
		}
	}

	// sudokupad link format
	if (reSudokuPadUrl.test(input)) {
		const { puzzleid: rawPuzzleId } = input.match(reSudokuPadUrl)!.groups!;
		return await convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	// sudokupad.app url format
	if (reCtc.test(input)) {
		const { puzzleid: rawPuzzleId } = input.match(reCtc)!.groups!;
		return await convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	// raw puzzle id
	if (SP_PuzzleLoader.getPuzzleFormat(input)) {
		const rawPuzzleId = input;
		return await convertPuzzleIdToPuzzleId(rawPuzzleId, flags);
	}

	// not a URL, probably a naked short ID
	if (!/[:]/.test(input) && input.length < 100) {
		return input;
	}

	throw new ConverterError('Not a SudokuPad, f-puzzles or Penpa URL');
}

function PuzzleToPuzzleId(puzzle: any, flags?: FlagValues): string {
	// scl content
	if (isSclFormat(puzzle)) {
		const sclPuzzle = puzzle as SclPuzzle;
		const settings = takePuzzleSettings(sclPuzzle);
		return encodeSCLPuz(sclPuzzle, settings);
	}

	// f-puzzles content
	if (isFPuzzlesFormat(puzzle)) {
		const settings = takePuzzleSettings(puzzle);
		if (flags?.fpuzzles2scl) {
			const sclPuzzle = SP_loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
			return encodeSCLPuz(sclPuzzle, settings);
		} else {
			const puzzleId = 'fpuzzles' + SP_loadFPuzzle.compressPuzzle(JSON.stringify(puzzle));
			return addSettingsToPuzzleId(puzzleId, settings);
		}
	}

	throw new ConverterError('Not a SudokuPad or f-puzzles JSON puzzle format');
}

export async function convertPuzzleIdToPuzzle(rawPuzzleId: string) {
	const { isRemotePuzzleId: SP_isRemotePuzzleId, parsePuzzleData: SP_parsePuzzleData, fetchPuzzle: SP_fetchPuzzle } = SP_PuzzleLoader;

	let puzzleId = stripOptions(rawPuzzleId);

	if (SP_isRemotePuzzleId(puzzleId)) {
		try {
			// expand short puzzleid
			puzzleId = await SP_fetchPuzzle(puzzleId);
			if (!puzzleId || SP_isRemotePuzzleId(puzzleId)) {
				throw new ConverterError('Short puzzle ID not found');
			}
		} catch (err) {
			console.error(err);
			throw new ConverterError('Short puzzle ID not found');
		}
	}

	if (reFPuzPrefix.test(puzzleId)) {
		try {
			let decodedUrl = SP_loadFPuzzle.saveDecodeURIComponent(stripFPuzPrefix(puzzleId));
			return JSON.parse(SP_loadFPuzzle.decompressPuzzle(decodedUrl)!);
		} catch (err) {
			console.error(err);
			throw new ConverterError('Error while decoding F-Puzzle format');
		}
	} else {
		return await SP_parsePuzzleData(puzzleId);
	}
}

function stripOptions(rawPuzzleId: string) {
	// const posPuzzelid = rawPuzzleId.indexOf('?puzzleid=');
	// let puzzleId = posPuzzelid >= 0 ? rawPuzzleId.slice(posPuzzelid + '?puzzleid='.length) : rawPuzzleId;
	let puzzleId = rawPuzzleId;
	// Strip off parameters (settings)
	puzzleId = puzzleId.split('?')[0];
	puzzleId = puzzleId.split('&')[0];
	return puzzleId;
}

async function convertPuzzleIdToPuzzleId(rawPuzzleId: string, flags: FlagValues): Promise<string> {
	const { isRemotePuzzleId: SP_isRemotePuzzleId, parsePuzzleData: SP_parsePuzzleData, fetchPuzzle: SP_fetchPuzzle } = SP_PuzzleLoader;

	// Grab explicit puzzleid
	const posPuzzelid = rawPuzzleId.indexOf('?puzzleid=');
	if (posPuzzelid >= 0) {
		rawPuzzleId = rawPuzzleId.slice(posPuzzelid + '?puzzleid='.length);
	}

	const urlSettings = getSettingsFromURLAndMetadata(rawPuzzleId, {} as any);
	let puzzleId = stripOptions(rawPuzzleId);

	if (SP_isRemotePuzzleId(puzzleId)) {
		try {
			// expand short puzzleid
			puzzleId = (await SP_fetchPuzzle(puzzleId)) ?? puzzleId;
			if (!puzzleId || SP_isRemotePuzzleId(puzzleId)) {
				return rawPuzzleId; // Return original puzzleId if unable to fetch
			}
		} catch (err) {
			return rawPuzzleId;
		}
	}

	let sclPuzzle = (await SP_parsePuzzleData(puzzleId)) as SclPuzzle;
	if (!isSclFormat(sclPuzzle)) {
		return rawPuzzleId; // Return orignal puzzleId when unable to parse
	}

	var anyUpdate = convertPuzzleData(sclPuzzle, flags, urlSettings);
	const settings = takePuzzleSettings(sclPuzzle);
	if (!anyUpdate) {
		return addSettingsToPuzzleId(rawPuzzleId, settings); // No changes, return original puzzleId
	}

	puzzleId = encodeSCLPuz(sclPuzzle, settings);

	return puzzleId;
}

function convertPuzzleData(puzzle: SclPuzzle, flags: FlagValues, urlSettings?: Dictionary<string>): boolean {
	var anyUpdate = false;

	if (flags.foglink) {
		anyUpdate ||= convertDynamicFog(puzzle);
	}

	if (flags.metadata) {
		// Convert only when not f-puzzles format or when forced to SCL format
		if (!isFPuzzlesFormat(puzzle) || flags.fpuzzles2scl) {
			anyUpdate ||= convertMetadata(puzzle);
		}
	}

	if (Object.keys(urlSettings ?? {}).length > 0) {
		if (flags.metadata || puzzle.metadata) {
			puzzle.metadata ??= {};
			// Replace metadata.settings with urlSettings
			const metadataSettings = {} as Dictionary<string>;
			puzzle.metadata.settings = metadataSettings;
			for (let key in urlSettings) {
				let value = urlSettings[key];
				if (metadataSettings[key] !== value) {
					metadataSettings[key] = value;
					anyUpdate = true;
				}
			}
		}
	}

	if (flags.reducedata) {
		anyUpdate ||= reducePuzzleData(puzzle);
	}

	return anyUpdate;
}
