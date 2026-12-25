import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const srcRoot = join(root, 'src');

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path);
    return /\.(?:css|ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const sourceFiles = walk(srcRoot);
const styleFiles = sourceFiles.filter((path) => path.endsWith('.css'));
const codeFiles = sourceFiles.filter((path) => /\.tsx?$/.test(path));

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split(/\r?\n/).length;
}

it('does not reintroduce the legacy forest-green brand color or hard-coded green shades', () => {
  const legacy = /#14634d|rgb\(\s*20\s*,\s*99\s*,\s*77\s*\)/giu;
  const findings: string[] = [];

  for (const path of [...styleFiles, ...codeFiles]) {
    const text = readFileSync(path, 'utf8');
    for (const match of text.matchAll(legacy)) {
      findings.push(`${relative(root, path)}:${lineOf(text, match.index ?? 0)} ${match[0]}`);
    }
  }

  expect(findings).toEqual([]);
});

it('does not use Tailwind green/emerald/teal utilities for brand or action UI', () => {
  // Tailwind palette colors stay reserved for status via the --ok/--ok-l tokens.
  const banned =
    /(?:^|[^A-Za-z0-9_-])(?:[a-z-]+:)*(?:bg|text|border|ring|from|to|via|fill|stroke|divide|outline|accent|shadow|placeholder|decoration|caret)-(?:green|emerald|teal)(?:-\d{2,3})?(?:\/\d+)?(?=$|[^A-Za-z0-9_-])/g;
  const findings: string[] = [];

  for (const path of codeFiles) {
    const text = readFileSync(path, 'utf8');
    for (const match of text.matchAll(banned)) {
      findings.push(`${relative(root, path)}:${lineOf(text, match.index ?? 0)} ${match[0].trim()}`);
    }
  }

  expect(findings).toEqual([]);
});

it('declares brand, status and surface tokens once in the root stylesheet', () => {
  const globals = readFileSync(join(srcRoot, 'styles', 'globals.css'), 'utf8');
  const tokens: Record<string, string> = {
    '--brand': '#166DAC',
    '--brand-d': '#104972',
    '--brand-l': '#E9F1F6',
    '--ink': '#14202E',
    '--muted': '#5A6676',
    '--line': '#DDE3EB',
    '--bg': '#F3F6FA',
    '--card': '#fff',
    '--ok': '#17703A',
    '--ok-l': '#E3F4E8',
    '--warn': '#8A4B08',
    '--warn-l': '#FFF2DF',
    '--bad': '#A3271A',
    '--bad-l': '#FCE7E3',
  };

  for (const [name, value] of Object.entries(tokens)) {
    const declarations = globals.match(new RegExp(`${name}\\s*:`, 'g')) ?? [];
    expect(declarations, `${name} must be declared exactly once`).toHaveLength(1);
    expect(globals).toMatch(new RegExp(`${name}\\s*:\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')};`));
  }

  // Remaining greens are status-only and must stay mapped to --ok/--ok-l.
  const greenHexes = globals.match(/#[0-9a-f]{6}\b/gi) ?? [];
  const allowedGreens = new Set(['#17703A', '#E3F4E8']);
  for (const hex of greenHexes) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const isGreenish = g > r && g > b && g - Math.min(r, b) > 20;
    if (isGreenish) {
      expect(allowedGreens.has(hex.toUpperCase()), `unexpected green ${hex}`).toBe(true);
    }
  }
});

it('loads and applies only the Be Vietnam Pro type family', () => {
  const globals = readFileSync(join(srcRoot, 'styles', 'globals.css'), 'utf8');
  expect(globals).toMatch(/--font-sans:\s*'Be Vietnam Pro',\s*system-ui,\s*-apple-system,\s*sans-serif;/);

  const tailwind = readFileSync(join(root, 'tailwind.config.ts'), 'utf8');
  expect(tailwind).not.toMatch(/Plus Jakarta Sans|JetBrains Mono/i);
  expect(tailwind).toMatch(/sans:\s*\['var\(--font-sans\)'\]/);

  const indexHtml = join(root, 'index.html');
  if (existsSync(indexHtml)) {
    const html = readFileSync(indexHtml, 'utf8');
    expect(html).toMatch(/Be\+Vietnam\+Pro/);
    expect(html).not.toMatch(/Plus\+Jakarta\+Sans|JetBrains\+Mono/i);
  }

  const findings: string[] = [];
  for (const path of [...styleFiles, ...codeFiles]) {
    const text = readFileSync(path, 'utf8');
    if (/Plus Jakarta Sans|JetBrains Mono/i.test(text)) {
      findings.push(relative(root, path));
    }
  }
  expect(findings).toEqual([]);
});
