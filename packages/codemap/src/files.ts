/** Which files a project's map covers: git-tracked sources that are not tests, or what package.json's `codemap` key says. */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

export interface Config {
  include?: string[]
  exclude?: string[]
}

/** The root of the git repository that contains `dir`. */
export function projectRoot(dir: string): string {
  return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' }).trim()
}

/** The `codemap` key of the project's package.json, or an empty config. */
export function readConfig(root: string): Config {
  const file = path.join(root, 'package.json')
  if (!fs.existsSync(file)) return {}
  return JSON.parse(fs.readFileSync(file, 'utf8')).codemap ?? {}
}

/** A glob (`**`, `*`, `?`, `{a,b}`) as a regular expression over a slash-separated path. */
export function globToRegExp(glob: string): RegExp {
  let out = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      i++
      if (glob[i + 1] === '/') {
        i++
        out += '(?:.*/)?'
      } else out += '.*'
    } else if (c === '*') out += '[^/]*'
    else if (c === '?') out += '[^/]'
    else if (c === '{') out += '(?:'
    else if (c === '}') out += ')'
    else if (c === ',' && /\{[^}]*$/.test(glob.slice(0, i))) out += '|'
    else out += c.replace(/[.+^$()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`)
}

const matches = (globs: string[], file: string) => globs.some(g => globToRegExp(g).test(file))

/** The files the map covers, relative to the root and sorted. */
export function sourceFiles(root: string): string[] {
  const { include, exclude } = readConfig(root)
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(f => f && fs.existsSync(path.join(root, f)))
  const keep = include
    ? (f: string) => matches(include, f) && !(exclude && matches(exclude, f))
    : (f: string) => /\.(ts|tsx|js)$/.test(f) && !/\.(test|spec)\./.test(f) && !(exclude && matches(exclude, f))
  return listed.filter(keep).sort()
}
