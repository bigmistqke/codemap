/** The exports of one file, each with its signature and the first line of its JSDoc, read through TypeScript 7's native compiler (its unstable API). */
import path from 'node:path'
import { API, NodeBuilderFlags } from 'typescript/unstable/sync'
import type { Checker } from 'typescript/unstable/sync'
import { NodeFlags, SyntaxKind, getTextOfJSDocComment, isArrowFunction, isEnumDeclaration, isExportAssignment, isExportDeclaration, isFunctionDeclaration, isFunctionExpression, isIdentifier, isInterfaceDeclaration, isNamespaceExport, isTypeAliasDeclaration, isVariableStatement, isClassDeclaration, type JSDoc, type Node, type SourceFile } from 'typescript/unstable/ast'

export interface ExportInfo {
  kind: 'function' | 'const' | 'type' | 'interface' | 'class' | 'enum' | 'default' | 'reexport'
  name: string
  signature: string
  summary?: string
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

function summaryOf(node: Node): string | undefined {
  const docs = node.jsDoc as readonly JSDoc[] | undefined
  const doc = docs?.[docs.length - 1]
  if (!doc) return undefined
  const text = typeof doc.comment === 'string' ? doc.comment : getTextOfJSDocComment(doc.comment)
  return text?.split('\n').map(l => l.trim()).find(Boolean)
}

/** The source of a node from its start up to (not including) `end`, without its leading comments and modifiers noise. */
function head(sf: SourceFile, node: Node, end: number): string {
  return squash(sf.text.slice(node.getStart(sf), end)).replace(/\s*[{;]$/, '')
}

const modifiersOf = (node: Node) => (node as { modifiers?: readonly Node[] }).modifiers
const isExported = (node: Node) => !!modifiersOf(node)?.some(m => m.kind === SyntaxKind.ExportKeyword)
const isDefault = (node: Node) => !!modifiersOf(node)?.some(m => m.kind === SyntaxKind.DefaultKeyword)

/** Every export of the file, in source order. */
export function exportsOf(file: string): ExportInfo[] {
  const fileName = path.resolve(file)
  const api = new API({ cwd: path.dirname(fileName) })
  try {
    const snapshot = api.updateSnapshot({ openFiles: [fileName] })
    const project = snapshot.getDefaultProjectForFile(fileName)
    const sf = project?.program.getSourceFile(fileName)
    if (!project || !sf) return []
    return collect(sf, project.checker)
  } finally {
    api.close()
  }
}

function collect(sf: SourceFile, checker: Checker): ExportInfo[] {
  const out: ExportInfo[] = []
  const docs = new Map<string, string | undefined>()
  for (const st of sf.statements) {
    const name = (st as { name?: { text: string } }).name?.text
    if (name) docs.set(name, summaryOf(st))
    if (isVariableStatement(st)) for (const d of st.declarationList.declarations) if (isIdentifier(d.name)) docs.set(d.name.text, summaryOf(st))
  }
  for (const st of sf.statements) {
    if (isFunctionDeclaration(st) && (isExported(st) || isDefault(st)) && (st.name || isDefault(st))) {
      const sig = head(sf, st, st.body ? st.body.getStart(sf) : st.end)
      out.push({ kind: isDefault(st) ? 'default' : 'function', name: st.name?.text ?? 'default', signature: sig.replace(/^export\s+(default\s+)?/, ''), summary: summaryOf(st) })
    } else if (isClassDeclaration(st) && (isExported(st) || isDefault(st))) {
      const brace = st.members.pos - 1
      out.push({ kind: isDefault(st) ? 'default' : 'class', name: st.name?.text ?? 'default', signature: head(sf, st, brace).replace(/^export\s+(default\s+)?/, ''), summary: summaryOf(st) })
    } else if (isInterfaceDeclaration(st) && isExported(st)) {
      out.push({ kind: 'interface', name: st.name.text, signature: head(sf, st, st.members.pos - 1).replace(/^export\s+/, ''), summary: summaryOf(st) })
    } else if (isEnumDeclaration(st) && isExported(st)) {
      out.push({ kind: 'enum', name: st.name.text, signature: `enum ${st.name.text}`, summary: summaryOf(st) })
    } else if (isTypeAliasDeclaration(st) && isExported(st)) {
      out.push({ kind: 'type', name: st.name.text, signature: squash(st.getText(sf)).replace(/^export\s+/, '').replace(/;$/, ''), summary: summaryOf(st) })
    } else if (isVariableStatement(st) && isExported(st)) {
      const keyword = st.declarationList.flags & NodeFlags.Const ? 'const' : st.declarationList.flags & NodeFlags.Let ? 'let' : 'var'
      for (const d of st.declarationList.declarations) {
        if (!isIdentifier(d.name)) continue
        const fn = d.initializer && (isArrowFunction(d.initializer) || isFunctionExpression(d.initializer))
        let type: string
        const typeAt = (n: Node) => checker.getTypeAtLocation(n)
        const show = (t: ReturnType<typeof typeAt>) => (t ? squash(checker.typeToString(t, undefined, NodeBuilderFlags.NoTruncation)) : 'any')
        if (d.type) type = squash(d.type.getText(sf))
        else if (fn) type = show(typeAt(d.name))
        else {
          const t = typeAt(d.name)
          type = show(t && checker.getWidenedType(t))
        }
        out.push({ kind: 'const', name: d.name.text, signature: `${keyword} ${d.name.text}: ${type}`, summary: summaryOf(st) })
      }
    } else if (isExportDeclaration(st)) {
      const from = st.moduleSpecifier ? ` from ${st.moduleSpecifier.getText(sf)}` : ''
      const type = st.isTypeOnly ? 'type ' : ''
      if (!st.exportClause) out.push({ kind: 'reexport', name: '*', signature: `export ${type}*${from}`, summary: summaryOf(st) })
      else if (isNamespaceExport(st.exportClause)) out.push({ kind: 'reexport', name: st.exportClause.name.text, signature: `export ${type}* as ${st.exportClause.name.text}${from}`, summary: summaryOf(st) })
      else
        for (const el of st.exportClause.elements) {
          const local = (el.propertyName ?? el.name).text
          out.push({ kind: 'reexport', name: el.name.text, signature: `export ${type}{ ${el.propertyName ? `${local} as ` : ''}${el.name.text} }${from}`, summary: summaryOf(st) ?? (from ? undefined : docs.get(local)) })
        }
    } else if (isExportAssignment(st)) {
      out.push({ kind: 'default', name: 'default', signature: `export default ${squash(st.expression.getText(sf)).slice(0, 60)}`, summary: summaryOf(st) })
    }
  }
  return out
}
