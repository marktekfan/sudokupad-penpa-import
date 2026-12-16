import { extractTriggerEffects } from './foglink-parser';
import { loadFPuzzle } from './sudokupad/fpuzzlesdecoder';
import type { SclPuzzle } from './sclpuzzle';
import { setPuzzleSetting } from './puzzle-settings';

export function fpuzHasDynamicFog(fpuzzleId: string) : boolean {
    console.log(fpuzzleId);
    let fpuzzle = loadFPuzzle.decodeFPuzzleData(fpuzzleId);
    console.log(fpuzzle);

	let edits = convertFogLink(fpuzzle);
	return edits.length > 0;
}

export function convertDynamicFog(puzzle: SclPuzzle): boolean {
	let edits = convertFogLink(puzzle);
	console.log(edits);
	if (edits.length == 0) {
		return false; // No updates
	}

	setPuzzleSetting(puzzle, 'foganim', 1);
	return true; // Updated
}

function convertFogLink(json: SclPuzzle) : any[] {	
	let edits = [] as any[];
	// Don't overwrite existing json.triggereffect
	if ((json.triggereffect || []).length === 0) {	
		try {
			let format = (json.cells) ? 'scl': 'fpuz';
			extractTriggerEffects(format, json);
		} catch(err) {
			const error = err as Error;
			if (error.message && !error.message.includes("Unable to find triggereffect markers")) {
				console.error(err);
				throw err;
			}
		}
	}
	return edits;
}
