

export function SnapshotValue({ value }: { value: unknown }) {
  if (value === undefined || value === null)
    return <span className="text-xs text-warning">Chưa cấu hình</span>;
  return <span className="font-medium">{String(value)}</span>;
}
