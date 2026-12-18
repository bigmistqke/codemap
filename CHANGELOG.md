# Changelog

## 0.2.0

- Reads files with TypeScript 7's native compiler instead of the JavaScript TypeScript 5 one. It runs through TypeScript's unstable API, so a later TypeScript 7 release may need a codemap update.
- The output of `codemap <file>` is unchanged, including the inferred types of exports.

## 0.1.0

First release.

- `codemap` lists every source file with the one-line header at its top, grouped by folder.
- `codemap <folder>` lists only that folder; `codemap <file>` shows the file's header and each export with its signature and the first line of its JSDoc.
- `codemap --check` names each source file without a header and exits 1, for CI.
- Covers every `.ts`, `.tsx` and `.js` file git tracks or would track (not ignored), tests excepted; a `codemap` key in `package.json` gives `include` and `exclude` globs.
- A `codemap` skill teaches an agent to use the command instead of opening files, and how to write a header.
