// Round 6b-A.1 (M4): find every number in TypeScript source through its syntax tree, so comments and strings never
// count and numbers inside template substitutions do. Review R6b-A.1 (B5): a fully constant arithmetic expression
// (such as 1 / (1 + 1)) counts as its result, a number in a string that the code converts (Number('0.5'),
// parseFloat, parseInt) counts too, and the source tree is walked recursively.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import ts from 'typescript';

export interface FoundNumber {
  /** Path relative to the scanned directory, with '/' as separator. */
  file: string;
  line: number;
  value: number;
  /** The source line, trimmed. */
  code: string;
  /** The expression around the number (the parent of the constant expression), as written. */
  context: string;
}

const CONVERSIONS = new Set(['Number', 'parseFloat', 'parseInt']);

/** The value of a fully constant numeric expression, or undefined if it depends on anything else. */
function fold(node: ts.Node): number | undefined {
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isBigIntLiteral(node)) return Number(node.text.replace(/n$/, ''));
  if (ts.isParenthesizedExpression(node)) return fold(node.expression);
  if (ts.isPrefixUnaryExpression(node)) {
    const v = fold(node.operand);
    if (v === undefined) return undefined;
    if (node.operator === ts.SyntaxKind.MinusToken) return -v;
    if (node.operator === ts.SyntaxKind.PlusToken) return v;
    return undefined;
  }
  if (ts.isBinaryExpression(node)) {
    const a = fold(node.left);
    const b = fold(node.right);
    if (a === undefined || b === undefined) return undefined;
    switch (node.operatorToken.kind) {
      case ts.SyntaxKind.PlusToken: return a + b;
      case ts.SyntaxKind.MinusToken: return a - b;
      case ts.SyntaxKind.AsteriskToken: return a * b;
      case ts.SyntaxKind.SlashToken: return a / b;
      case ts.SyntaxKind.PercentToken: return a % b;
      case ts.SyntaxKind.AsteriskAsteriskToken: return a ** b;
      default: return undefined;
    }
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && CONVERSIONS.has(node.expression.text) && node.arguments.length > 0) {
    const [first, ...rest] = node.arguments;
    if (!first || !(ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) return undefined;
    const radix = rest.map((x) => fold(x));
    if (radix.some((x) => x === undefined)) return undefined;
    const fn = node.expression.text;
    const v = fn === 'Number' ? Number(first.text) : fn === 'parseFloat' ? Number.parseFloat(first.text) : Number.parseInt(first.text, radix[0]);
    return Number.isNaN(v) ? undefined : v;
  }
  return undefined;
}

/** Numbers in one source text: each outermost constant expression once, with its value. */
export function numbersIn(file: string, text: string): FoundNumber[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const lines = text.split('\n');
  const out: FoundNumber[] = [];
  const visit = (node: ts.Node) => {
    const v = ts.isExpression(node) ? fold(node) : undefined;
    if (v !== undefined) {
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
      out.push({ file, line, value: v, code: (lines[line - 1] ?? '').trim(), context: node.parent.getText(sf).replace(/\s+/g, ' ') });
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function tsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...tsFiles(p));
    else if (name.endsWith('.ts')) out.push(p);
  }
  return out;
}

/** Every number in every .ts file under `dir`, recursively. */
export function numbersInDir(dir: string): FoundNumber[] {
  const out: FoundNumber[] = [];
  for (const p of tsFiles(dir)) out.push(...numbersIn(relative(dir, p).split(sep).join('/'), readFileSync(p, 'utf8')));
  return out;
}
