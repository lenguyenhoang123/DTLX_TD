import { describe, expect, it } from 'vitest';
import { buildTsv, sanitizeCell } from './clipboard';

describe('sanitizeCell', () => {
  it('prefixes formula-triggering cells with an apostrophe', () => {
    for (const v of [
      '=cmd|"/c calc"!A1',
      '+SUM(1,2)',
      '@RM(1)',
      '  =1+1', // whitespace before the trigger char
      '\t=2+2',
      '-cmd', // dash + non-digit
    ]) {
      expect(sanitizeCell(v)).toMatch(/^'/);
    }
  });

  it('leaves safe data unchanged', () => {
    expect(sanitizeCell('51A-999.01')).toBe('51A-999.01');
    expect(sanitizeCell(-123)).toBe('-123'); // negative number
    expect(sanitizeCell('-42.5')).toBe('-42.5'); // negative string
    expect(sanitizeCell('0123456789')).toBe('0123456789');
    expect(sanitizeCell('Nguyen Van A')).toBe('Nguyen Van A');
    expect(sanitizeCell('x=1')).toBe('x=1');
    expect(sanitizeCell(null)).toBe('');
    expect(sanitizeCell(undefined)).toBe('');
  });

  it('flattens tabs/newlines/control chars inside a cell', () => {
    expect(sanitizeCell('a\tb\nc')).toBe('a b c');
  });
});

describe('buildTsv', () => {
  it('sanitizes headers and cells, joins with tabs', () => {
    const tsv = buildTsv(['plate', 'note'], [['=1+1', 'ok'], ['51A-1', -5]]);
    const lines = tsv.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('plate\tnote');
    expect(lines[1]).toBe("'=1+1\tok");
    expect(lines[2]).toBe('51A-1\t-5');
  });
});
