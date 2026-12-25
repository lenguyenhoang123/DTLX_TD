import { describe, expect, it } from 'vitest';
import ts from 'typescript';
import { relative, resolve } from 'node:path';

const root = process.cwd();
const src = resolve(root, 'src');
const admin = 'src/components/features/admin/';
const compatibilityEntries = new Set([
  'BillingPages.tsx',
  'CoursesPage.tsx',
  'DocumentsPages.tsx',
  'ExamsPages.tsx',
  'FinanceExtendedPages.tsx',
  'FinancePages.tsx',
  'GraduationPages.tsx',
  'OperationsPages.tsx',
  'PortalPages.tsx',
  'SettingsPage.tsx',
  'StudentsPage.tsx',
]);
const pathKey = (path: string) => relative(root, path).replaceAll('\\', '/');

function runtimeSpecifiers(source: ts.SourceFile): string[] {
  const specifiers: string[] = [];
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (clause?.isTypeOnly) continue;
      if (
        clause &&
        !clause.name &&
        clause.namedBindings &&
        ts.isNamedImports(clause.namedBindings) &&
        clause.namedBindings.elements.length > 0 &&
        clause.namedBindings.elements.every((element) => element.isTypeOnly)
      ) {
        continue;
      }
      if (ts.isStringLiteral(statement.moduleSpecifier)) {
        specifiers.push(statement.moduleSpecifier.text);
      }
    } else if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      if (
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause) &&
        statement.exportClause.elements.length > 0 &&
        statement.exportClause.elements.every((element) => element.isTypeOnly)
      ) {
        continue;
      }
      if (statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
        specifiers.push(statement.moduleSpecifier.text);
      }
    }
  }
  return specifiers;
}

function buildGraph() {
  const configPath = resolve(root, 'tsconfig.app.json');
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
  const files = ts.sys
    .readDirectory(src, ['.ts', '.tsx'])
    .filter((file) => {
      const key = pathKey(file);
      return (
        !key.startsWith('src/api/models/') &&
        !key.startsWith('src/api/endpoints/') &&
        !/\.(?:d|test|spec)\.tsx?$/.test(key)
      );
    });
  const graph = new Map(files.map((file) => [pathKey(file), [] as string[]]));
  const cache = ts.createModuleResolutionCache(root, (file) => file, parsed.options);
  for (const file of files) {
    const content = ts.sys.readFile(file);
    if (content === undefined) throw new Error(`Cannot read ${file}`);
    const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
    for (const specifier of runtimeSpecifiers(source)) {
      if (!specifier.startsWith('.') && !specifier.startsWith('@')) continue;
      const resolved = ts.resolveModuleName(
        specifier,
        file,
        parsed.options,
        ts.sys,
        cache,
      ).resolvedModule;
      if (!resolved) continue;
      const target = pathKey(resolved.resolvedFileName);
      if (graph.has(target)) graph.get(pathKey(file))!.push(target);
    }
  }
  return graph;
}

function findCycles(graph: Map<string, string[]>): string[] {
  const active = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];
  const cycles = new Set<string>();
  function visit(file: string) {
    if (active.has(file)) {
      cycles.add([...stack.slice(stack.indexOf(file)), file].join(' -> '));
      return;
    }
    if (visited.has(file)) return;
    active.add(file);
    stack.push(file);
    for (const target of graph.get(file) ?? []) visit(target);
    stack.pop();
    active.delete(file);
    visited.add(file);
  }
  for (const file of graph.keys()) visit(file);
  return [...cycles].sort();
}

describe('frontend architecture boundaries', () => {
  const graph = buildGraph();

  it('scans the application and the extracted admin modules', () => {
    expect(graph.size).toBeGreaterThan(0);
    expect(graph.has(admin + 'finance/payments/PaymentFormDialog.tsx')).toBe(true);
    expect(graph.has(admin + 'students/intake/IntakeDialog.tsx')).toBe(true);
  });

  it('keeps static runtime imports free of circular dependencies outside generated API code', () => {
    expect(findCycles(graph)).toEqual([]);
  });

  it('does not import legacy page facades from extracted admin feature modules', () => {
    const violations: string[] = [];
    for (const [file, dependencies] of graph) {
      if (!file.startsWith(admin) || !file.slice(admin.length).includes('/')) continue;
      for (const target of dependencies) {
        if (target.startsWith(admin) && compatibilityEntries.has(target.slice(admin.length))) {
          violations.push(`${file} -> ${target}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
