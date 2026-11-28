// Round 6b-A.1 (M4): find every numeric literal in TypeScript source through its syntax tree, so comments and
// strings never count and numbers inside template substitutions do.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

export interface FoundNumber {
  file: string;
  line: number;
  value: number;
  /** The source line, trimmed. */
  code: string;
  /** The expression around the number (its parent node), as written. */
  context: string;
}

/** Numeric literals in one source text; a unary minus in front belongs to the number. */
export function numbersIn(file: string, text: string): FoundNumber[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const lines = text.split('\n');
  const out: FoundNumber[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isNumericLiteral(node) || ts.isBigIntLiteral(node)) {
      const negative = ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken;
      const value = Number(node.text.replace(/n$/, '')) * (negative ? -1 : 1);
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
      const around = negative ? node.parent.parent : node.parent;
      out.push({ file, line, value, code: (lines[line - 1] ?? '').trim(), context: around.getText(sf).replace(/\s+/g, ' ') });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

export function numbersInDir(dir: string): FoundNumber[] {
  const out: FoundNumber[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts')).sort()) out.push(...numbersIn(f, readFileSync(join(dir, f), 'utf8')));
  return out;
}
