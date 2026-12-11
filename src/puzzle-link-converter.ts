import { loadFPuzzle } from './sudokupad/fpuzzlesdecoder';
import { PuzzleZipper } from './sudokupad/puzzlezipper';
import { PuzzleLoader } from './sudokupad/puzzleloader';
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

const reFpuzzlesUrl = /^\s*(http[s]?:\/\/)?([a-z]+\.)?f-puzzles.com\/.*\?load=(?<fpuzzleid>[^&]+)/;
const reSudokuPadUrl = /^\s*(?<puzzleid>sudokupad:\/\/puzzle\/(.+))/;
const reCtc = /(?:^\s*(http[s]?:\/\/)?(app.crackingthecryptic.com|([a-z]+\.)?sudokupad.app))(?:\/sudoku(?:\.html)?)?\/?(?:\?puzzleid=)?(?<puzzleid>.+)/;

export function encodeSCLPuz(puzzle: SclPuzzle | string) {
	const { zip } = PuzzleZipper;
	return 'scl' + loadFPuzzle.compressPuzzle(zip(puzzle));
}

export function isSclFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.id && puzzle.cells ? true : false;
}
export function isFPuzzlesFormat(puzzle: any): puzzle is SclPuzzle {
	return puzzle.size && puzzle.grid ? true : false;
}

export async function convertPuzzleAsync(input: string, flags: FlagValues) {
	const { unzip } = PuzzleZipper;
	let url = await expandTinyUrlAsync(input.trim());
	if (!url) throw new ConverterError('empty puzzle id');

	// Penpa+ url format
	if (PenpaLoader.isPenpaUrl(url)) {
		let sclpuzzle = new PenpaToSclConverter(flags).convertPenpaToScl(url);
		if (!sclpuzzle) throw new ConverterError('Unexpected error occured during Penpa conversion. Please contact MarkTekfan');

		convertPuzzleData(sclpuzzle, flags);

		let settings = Object.entries(sclpuzzle.settings || {})
			.map(([k, v]) => `setting-${k}=${v}`)
			.join('&');
		delete sclpuzzle.settings;
		gtag('event', 'convert_penpa', {
			'settings': settings
		});
		return encodeSCLPuz(sclpuzzle) + (settings ? '?' + settings : '');
	}

	// f-puzzles url format
	if (reFpuzzlesUrl.test(url)) {
		let { fpuzzleid } = url.match(reFpuzzlesUrl)!.groups!;
		if (flags.fpuzzles2scl || (flags.foglink && fpuzHasDynamicFog(fpuzzleid))) {
			let sclpuzzle = loadFPuzzle.parseFPuzzle(fpuzzleid) as SclPuzzle;

			convertPuzzleData(sclpuzzle, flags);

			let settings = Object.entries(sclpuzzle.settings || {})
				.map(([k, v]) => `setting-${k}=${v}`)
				.join('&');
			delete sclpuzzle.settings;
			gtag('event', 'convert_fpuzzles', {
				'settings': settings
			});
			return encodeSCLPuz(sclpuzzle) + (settings ? '?' + settings : '');
		} else {
			gtag('event', 'convert_fpuzzles');
			return 'fpuzzles' + fpuzzleid;
		}
	}

	// sudokupad link format
	if (reSudokuPadUrl.test(url)) {
		let { puzzleid } = url.match(reSudokuPadUrl)!.groups!;
		puzzleid = await convertPuzzleDataPuzzleId(puzzleid, flags);
		return puzzleid;
	}

	// sudokupad.app url format
	if (reCtc.test(url)) {
		let { puzzleid } = url.match(reCtc)!.groups!;
		puzzleid = await convertPuzzleDataPuzzleId(puzzleid, flags);
		return puzzleid;
	}

	// raw puzzle id
	if (PuzzleLoader.getPuzzleFormat(url)) {
		return url;
	}

	// JSON format, should be scl or f-puzzles content
	if (url.includes('{')) {
		// Remove leading and trailing whitespace and quotes from the JSON string
		let json = url.replace(/^[\s'"]+/, '').replace(/[\s'"]+$/, '');

		try {
			let puzzle = {} as unknown;
			try {
				puzzle = JSON.parse(json);
			} catch {
				puzzle = JSON.parse(unzip(json));
			}

			if (isFPuzzlesFormat(puzzle)) {
				if (flags?.fpuzzles2scl) {
					puzzle = loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
				}
			}

			gtag('event', 'convert_json');			
			convertPuzzleData(puzzle as any, flags);
			return convertToPuzzleId(puzzle, flags);

		} catch (ex: any) {
			throw new ConverterError(ex.message);
		}
	}

	// not a URL, probably a naked short ID
	if (!/[:]/.test(url) && url.length < 100) {
		return url;
	}

	throw new ConverterError('Not a SudokuPad, f-puzzles or Penpa URL');
}

export function convertToPuzzleId(puzzle: any, flags?: FlagValues): string {
	let settings = Object.entries((puzzle as SclPuzzle).settings || {})
		.map(([k, v]) => `setting-${k}=${v}`)
		.join('&');
	delete (puzzle as SclPuzzle).settings;

	// scl content
	if (isSclFormat(puzzle)) {
		var puzzleId = encodeSCLPuz(JSON.stringify(puzzle));
		return puzzleId + (settings ? '?' + settings : '');
	}

	// f-puzzles content
	if (isFPuzzlesFormat(puzzle)) {
		if (flags?.fpuzzles2scl) {
			let sclPuzzle = loadFPuzzle.parseFPuzzle(puzzle) as SclPuzzle;
			return encodeSCLPuz(sclPuzzle) + (settings ? '?' + settings : '');
		} else {
			var puzzleId = 'fpuzzles' + loadFPuzzle.compressPuzzle(JSON.stringify(puzzle));
			return puzzleId + (settings ? '?' + settings : '');
		}
	}

	throw new ConverterError('Not a SudokuPad or f-puzzles JSON puzzle format');
}

async function convertPuzzleDataPuzzleId(puzzleId: string, flags: FlagValues) : Promise<string> {
	const { isRemotePuzzleId, parsePuzzleData, fetchPuzzle } = PuzzleLoader;
	if (isRemotePuzzleId(puzzleId)) {
		try {
			// expand short puzzleid
			puzzleId = await fetchPuzzle(puzzleId) ?? puzzleId;
			if (!puzzleId || isRemotePuzzleId(puzzleId)) {
				return puzzleId;
			}
		} catch (err) {
			return puzzleId;
		}
	}

	let puzzle = await parsePuzzleData(puzzleId) as SclPuzzle;

	var anyUpdate = convertPuzzleData(puzzle, flags);
	if (!anyUpdate	) {
		return puzzleId; // No changes, return original puzzleId
	}
	
	let settings = Object.entries(puzzle.settings || {}).map(([k, v]) => `setting-${k}=${v}`).join('&');
	delete puzzle.settings;

	puzzleId = encodeSCLPuz(JSON.stringify(puzzle)) + (settings ? '?' + settings : '');
	return puzzleId;
}

function convertPuzzleData(puzzle: SclPuzzle, flags: FlagValues): boolean
{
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

	if (flags.reducedata) {
		anyUpdate ||= reducePuzzleData(puzzle);
	}

	return anyUpdate;
}

