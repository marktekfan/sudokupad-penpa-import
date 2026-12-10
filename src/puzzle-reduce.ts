import type { SclPuzzle } from "./sclpuzzle";

export function reducePuzzleData(puzzle: SclPuzzle): boolean {
	var anyUpdate = false;

	['underlays', 'overlays'].forEach(layername => {
		const layer = puzzle[layername as 'underlays' | 'overlays']!;
		layer?.forEach(i => {
			const item = i as any;
			// Remove angle if it's zero
			if (item.hasOwnProperty('angle') && !item.angle) {
				delete item.angle;
				anyUpdate = true;
			}
		});
	});
	
	// Compress SVG path data
	['lines'].forEach(layername => {
		const layer = puzzle[layername as 'lines']!;
		layer?.forEach(i => {
			const item = i as any;
			if (item.d) {
				const originalD = item.d;
				item.d = compressSvgPathData(item.d);
				if (item.d !== originalD) {
					anyUpdate = true;
				}
			}
		});
	});

	return anyUpdate;
}

// compress SVG path data by removing unnecessary spaces, and rounding numbers to a maximum of 3 decimals
function compressSvgPathData(d: string): string {
	d = d.replace(/[\s,]+/g, ' '); // Replace multiple spaces/commas with single space
	d = d.replace(/([MLCQZ]) /ig, '$1'); // Remove space after commands
	d = d.replace(/ ([MLCQZ])/ig, '$1'); // Remove space before commands
	d = d.replace(/([MLCQ])([MLCQ])/ig, '$1 $2'); // Add space between commands
	d = d.replace(/([-+]?\d*\.\d*)/g, (_, p1) => parseFloat(parseFloat(p1).toFixed(3)).toString()); // Round numbers to 3 decimals
	return d;
}	