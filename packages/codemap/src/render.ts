/** The text the commands print: the map of a folder, the page of a file, the files lacking a header. */
import path from 'node:path'
import { exportsOf } from './exports.ts'
import { headerOf } from './header.ts'
import { sourceFiles } from './files.ts'

/** The files under `scope` (a path relative to root, '' for all), as paths relative to it. */
function scoped(root: string, scope: string): string[] {
  const prefix = scope && scope !== '.' ? scope.replace(/\/$/, '') + '/' : ''
  return sourceFiles(root).filter(f => f.startsWith(prefix)).map(f => f.slice(prefix.length))
}

/** Every file in the folder with its header, grouped by directory, as `name  header`. */
export function renderMap(root: string, scope: string): string {
  const base = scope && scope !== '.' ? scope : ''
  const groups = new Map<string, string[]>()
  for (const rel of scoped(root, scope)) {
    const dir = path.dirname(rel)
    const header = headerOf(path.join(root, base, rel)) ?? '(no header)'
    groups.set(dir, [...(groups.get(dir) ?? []), `  ${path.basename(rel)}  ${header}`])
  }
  return [...groups].sort(([a], [b]) => (a === '.' ? -1 : b === '.' ? 1 : a < b ? -1 : a > b ? 1 : 0)).map(([dir, lines]) => `${dir === '.' ? '.' : dir + '/'}\n${lines.join('\n')}`).join('\n\n') + (groups.size ? '\n' : '')
}

/** A file's path, its header, and each export with its signature and summary. */
export function renderFile(root: string, rel: string): string {
  const lines = [rel, headerOf(path.join(root, rel)) ?? '(no header)', '']
  for (const e of exportsOf(path.join(root, rel))) {
    lines.push(e.signature)
    if (e.summary) lines.push(`  ${e.summary}`)
  }
  return lines.join('\n').trimEnd() + '\n'
}

/** `path: no header` per covered file without a header. */
export function missingHeaders(root: string): string[] {
  return sourceFiles(root).filter(f => !headerOf(path.join(root, f))).map(f => `${f}: no header`)
}
