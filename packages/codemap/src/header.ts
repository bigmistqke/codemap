/** The one-line header at the top of a file: the first line of the JSDoc block it starts with. */
import fs from 'node:fs'

/** The first line of the JSDoc block a file starts with, or undefined without one. */
export function headerOf(file: string): string | undefined {
  const text = fs.readFileSync(file, 'utf8').replace(/^#!.*\n/, '').trimStart()
  const block = /^\/\*\*([\s\S]*?)\*\//.exec(text)
  if (!block) return undefined
  const line = block[1].split('\n').map(l => l.replace(/^\s*\*? ?/, '').trim()).find(Boolean)
  return line || undefined
}
