/** The exports of one file, each with its signature and the first line of its JSDoc, read with the TypeScript compiler API. */
import path from 'node:path'
import ts from 'typescript'

export interface ExportInfo {
  kind: 'function' | 'const' | 'type' | 'interface' | 'class' | 'enum' | 'default' | 'reexport'
  name: string
  signature: string
  summary?: string
}

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()

function summaryOf(node: ts.Node): string | undefined {
  const docs = (node as { jsDoc?: ts.JSDoc[] }).jsDoc
  const doc = docs?.[docs.length - 1]
  if (!doc) return undefined
  const text = typeof doc.comment === 'string' ? doc.comment : ts.getTextOfJSDocComment(doc.comment)
  return text?.split('\n').map(l => l.trim()).find(Boolean)
}

/** The source of a node from its start up to (not including) `end`, without its leading comments and modifiers noise. */
function head(sf: ts.SourceFile, node: ts.Node, end: number): string {
  return squash(sf.text.slice(node.getStart(sf), end)).replace(/\s*[{;]$/, '')
}

const isExported = (node: ts.Node) => !!ts.getModifiers(node as ts.HasModifiers)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
const isDefault = (node: ts.Node) => !!ts.getModifiers(node as ts.HasModifiers)?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)

/** Every export of the file, in source order. */
export function exportsOf(file: string): ExportInfo[] {
  const program = ts.createProgram([path.resolve(file)], { allowJs: true, noResolve: true, skipLibCheck: true, noEmit: true, target: ts.ScriptTarget.ES2022 })
  const sf = program.getSourceFile(path.resolve(file))
  if (!sf) return []
  const checker = program.getTypeChecker()
  const out: ExportInfo[] = []
  const docs = new Map<string, string | undefined>()
  for (const st of sf.statements) {
    const name = (st as { name?: ts.Identifier }).name?.text
    if (name) docs.set(name, summaryOf(st))
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) docs.set(d.name.text, summaryOf(st))
  }
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && (isExported(st) || isDefault(st)) && (st.name || isDefault(st))) {
      const sig = head(sf, st, st.body ? st.body.getStart(sf) : st.end)
      out.push({ kind: isDefault(st) ? 'default' : 'function', name: st.name?.text ?? 'default', signature: sig.replace(/^export\s+(default\s+)?/, ''), summary: summaryOf(st) })
    } else if (ts.isClassDeclaration(st) && (isExported(st) || isDefault(st))) {
      const brace = st.members.pos - 1
      out.push({ kind: isDefault(st) ? 'default' : 'class', name: st.name?.text ?? 'default', signature: head(sf, st, brace).replace(/^export\s+(default\s+)?/, ''), summary: summaryOf(st) })
    } else if (ts.isInterfaceDeclaration(st) && isExported(st)) {
      out.push({ kind: 'interface', name: st.name.text, signature: head(sf, st, st.members.pos - 1).replace(/^export\s+/, ''), summary: summaryOf(st) })
    } else if (ts.isEnumDeclaration(st) && isExported(st)) {
      out.push({ kind: 'enum', name: st.name.text, signature: `enum ${st.name.text}`, summary: summaryOf(st) })
    } else if (ts.isTypeAliasDeclaration(st) && isExported(st)) {
      out.push({ kind: 'type', name: st.name.text, signature: squash(st.getText(sf)).replace(/^export\s+/, '').replace(/;$/, ''), summary: summaryOf(st) })
    } else if (ts.isVariableStatement(st) && isExported(st)) {
      const keyword = st.declarationList.flags & ts.NodeFlags.Const ? 'const' : st.declarationList.flags & ts.NodeFlags.Let ? 'let' : 'var'
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue
        const fn = d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
        let type: string
        if (d.type) type = squash(d.type.getText(sf))
        else if (fn) type = squash(checker.typeToString(checker.getTypeAtLocation(d.name), undefined, ts.TypeFormatFlags.NoTruncation))
        else type = squash(checker.typeToString(checker.getWidenedType(checker.getTypeAtLocation(d.name)), undefined, ts.TypeFormatFlags.NoTruncation))
        out.push({ kind: 'const', name: d.name.text, signature: `${keyword} ${d.name.text}: ${type}`, summary: summaryOf(st) })
      }
    } else if (ts.isExportDeclaration(st)) {
      const from = st.moduleSpecifier ? ` from ${st.moduleSpecifier.getText(sf)}` : ''
      const type = st.isTypeOnly ? 'type ' : ''
      if (!st.exportClause) out.push({ kind: 'reexport', name: '*', signature: `export ${type}*${from}`, summary: summaryOf(st) })
      else if (ts.isNamespaceExport(st.exportClause)) out.push({ kind: 'reexport', name: st.exportClause.name.text, signature: `export ${type}* as ${st.exportClause.name.text}${from}`, summary: summaryOf(st) })
      else
        for (const el of st.exportClause.elements) {
          const local = (el.propertyName ?? el.name).text
          out.push({ kind: 'reexport', name: el.name.text, signature: `export ${type}{ ${el.propertyName ? `${local} as ` : ''}${el.name.text} }${from}`, summary: summaryOf(st) ?? (from ? undefined : docs.get(local)) })
        }
    } else if (ts.isExportAssignment(st)) {
      out.push({ kind: 'default', name: 'default', signature: `export default ${squash(st.expression.getText(sf)).slice(0, 60)}`, summary: summaryOf(st) })
    }
  }
  return out
}
