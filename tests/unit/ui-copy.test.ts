import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';
import { expect, it } from 'vitest';

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'api' ? [] : sourceFiles(path);
    return /(?<!\.test|\.spec|\.d)\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

it('keeps internal environment terms out of interface copy', () => {
  const root = fileURLToPath(new URL('../../src/', import.meta.url));
  const discouraged = /\b(?:API thật|chờ BE|source cũ|Sandbox)\b/iu;
  const findings: string[] = [];

  for (const path of sourceFiles(root)) {
    const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest);
    const visit = (node: ts.Node): void => {
      if (
        (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) &&
        discouraged.test(node.text.replace(/\s+/g, ' '))
      ) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        findings.push(`${relative(root, path)}:${line + 1} ${node.text.trim()}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }

  expect(findings).toEqual([]);
});
