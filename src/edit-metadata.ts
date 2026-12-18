import type { SclPuzzle } from './sclpuzzle';

export interface Metadata {
	title: string;
	author: string;
	rules: string;
	solution: string;
	msgcorrect: string;
	settings?: Dictionary;
}

export interface MetadataState {
	metadata: Metadata;
	dialogVisible: boolean;
	sourcePuzzle: SclPuzzle;
}

export function convertMetadata(puzzle: SclPuzzle): boolean {
	const metadata = getMetadata(puzzle);
	return updateMetadata(puzzle, metadata);
}

/// Get metadata from the puzzle, falling back to cage metadata if necessary
export function getMetadata(puzzle: SclPuzzle): Metadata {
	const metadata = (puzzle.metadata as unknown as Metadata) ?? {};

	metadata.title = (puzzle.metadata?.title?.toString() || getCageMetaData(puzzle, 'title')) as string;
	metadata.author = (puzzle.metadata?.author?.toString() || getCageMetaData(puzzle, 'author')) as string;
	metadata.rules = (puzzle.metadata?.rules?.toString() || getCageMetaData(puzzle, 'rules')) as string;
	metadata.solution = (puzzle.metadata?.solution?.toString() || getCageMetaData(puzzle, 'solution')) as string;
	metadata.msgcorrect = (puzzle.metadata?.msgcorrect?.toString() || getCageMetaData(puzzle, 'msgcorrect')) as string;

	return metadata;
}

export function updateMetadata(puzzle: SclPuzzle, metadata: Metadata): boolean {
	var anyUpdate = removeMetadataCages(puzzle);
	ensureMetadataPropery(puzzle);
	puzzle.metadata!.title = metadata.title.trim();
	puzzle.metadata!.author = metadata.author.trim();
	puzzle.metadata!.rules = metadata.rules.trim();
	puzzle.metadata!.solution = metadata.solution.trim();
	puzzle.metadata!.msgcorrect = (metadata.msgcorrect || '').trim();
	puzzle.metadata!.settings = metadata.settings;

	// Remove if it's empty
	if (!puzzle.metadata!.msgcorrect) delete puzzle.metadata!.msgcorrect;
	if (!puzzle.metadata!.solution) delete puzzle.metadata!.solution;
	if (Object.keys(puzzle.metadata!.settings ?? {}).length == 0) delete puzzle.metadata!.settings;

	return anyUpdate;
}

// Insert metadata after id
function ensureMetadataPropery(puzzle: SclPuzzle) {
	// Clone puzzle and temporarily remove all properties to re-insert metadata after id
	var clone = Object.assign({}, puzzle);
	Object.keys(puzzle).forEach(function (k) {
		if (puzzle.hasOwnProperty(k)) {
			delete puzzle[k as keyof SclPuzzle];
		}
	});
	puzzle.id = clone.id; // re-add id first
	puzzle.metadata = clone.metadata; // then metadata
	Object.assign(puzzle, clone); // restore other properties
	puzzle.metadata ??= {}; // Ensure metadata exists as object
}

const reMetaTags = /^(.+?):\s*([\s\S]+)/m; // Regular expression to match metadata tags in cage values

function getCageMetaData(puzzle: SclPuzzle, key: string): string {
	for (let cage of puzzle.cages || []) {
		if ((cage.cells || []).length === 0) {
			let [_, metaName, metaVal] = String(cage.value || '').match(reMetaTags) || [];
			if (metaName === key) {
				return metaVal.trim();
			}
		}
	}
	return '';
}

function removeMetadataCages(puzzle: SclPuzzle): boolean {
	const metadataNames = ['title', 'author', 'rules', 'solution', 'msgcorrect'];
	var update = false;
	let cages = puzzle.cages || [];
	for (let i = cages.length - 1; i >= 0; i--) {
		const cage = cages[i];
		if ((cage.cells || []).length === 0) {
			let [_, metaName, _metaVal] = String(cage.value || '').match(reMetaTags) || [];
			if (metadataNames.includes(metaName)) {
				// Remove cage with metadata
				cages.splice(i, 1);
				update = true;
			}
		}
	}
	return update;
}
