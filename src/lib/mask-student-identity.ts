export function maskStudentIdentity(value?: string | null): string {
  const tail = value?.replace(/\D/g, '').slice(-4);
  return tail ? `…${tail}` : '—';
}
