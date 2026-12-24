# Penpa+ puzzle importer

## Website

[`https://marktekfan.github.io/sudokupad-penpa-import/`](https://marktekfan.github.io/sudokupad-penpa-import/)

## Development

Install dependencies with `npm ci`, then run `npm run dev`, `npm run build`,
or `npm test -- --run`.

The TypeScript 7 compiler is installed as `@typescript/native`. Vue's
`vue-tsc` and the TypeScript ESLint tools still require the TypeScript 6
JavaScript API, so `typescript` is an alias for `@typescript/typescript6`.
The project's `npm run type-check` and `npm run build` therefore check Vue
files with TypeScript 6; running `tsc` directly does not check Vue files.
