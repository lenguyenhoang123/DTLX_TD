import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const forbidden = ['Long An', 'Tây Ninh', 'Bến Lức', 'lac.edu.vn', '02723', '0393 121'];

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'api' ? [] : sourceFiles(path);
    if (!/\.(ts|tsx)$/.test(entry.name) || /\.(test|spec)\.(ts|tsx)$/.test(entry.name)) return [];
    return [path];
  });
}

describe('center specific literals', () => {
  it('keeps center names and contact details out of application source', () => {
    const root = process.cwd();
    const files = [...sourceFiles(join(root, 'src')), join(root, 'index.html')];
    const matches = files.flatMap((file) => {
      const content = readFileSync(file, 'utf8');
      const centerLiterals = forbidden.filter((value) => content.includes(value)).map((value) => `${relative(root, file)}: ${value}`);
      // base.ts, seo.ts (ảnh chia sẻ) và icon trong index.html được trỏ thẳng tới thư mục ảnh của trung tâm.
      const landingPath = ![join('src', 'configs', 'base.ts'), join('src', 'lib', 'seo.ts'), 'index.html'].includes(relative(root, file)) && content.includes('landing/')
        ? [`${relative(root, file)}: landing/`]
        : [];
      return [...centerLiterals, ...landingPath];
    });
    expect(matches).toEqual([]);
  });
});
