export const MIN_QUOTA_COEFFICIENT = 0.01;
export const MAX_UNCAPPED_QUOTA_COEFFICIENT = 1000;

export function quotaCoefficientError(coefficient: string | number, legalLimit?: number): string | undefined {
  const value = Number(coefficient);
  const max = legalLimit ?? MAX_UNCAPPED_QUOTA_COEFFICIENT;
  if (value >= MIN_QUOTA_COEFFICIENT && value <= max) return undefined;
  if (legalLimit === undefined) return 'Hệ số phải từ 0,01 đến 1000.';
  return `Tối đa theo quy định: ${legalLimit}. Hệ số phải từ 0,01 đến ${legalLimit}.`;
}
