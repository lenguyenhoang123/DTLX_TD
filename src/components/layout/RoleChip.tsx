import { isReadOnlyRole } from '@/auth/permissions';

export function RoleChip({ role, label, name }: {
  role?: string | null;
  label: string;
  name?: string;
}) {
  const readOnly = isReadOnlyRole(role);
  return (
    <span className="ops-user-chip" title={[label, name, readOnly && 'chỉ xem'].filter(Boolean).join(' · ')}>
      {name && (
        <span className="ops-user-chip-avatar" aria-hidden="true">
          {name.trim().split(/\s+/).slice(-2).map((part) => part[0]?.toUpperCase() ?? '').join('')}
        </span>
      )}
      <span className="ops-user-chip-text">{name ? `${label} · ${name}` : label}</span>
      {readOnly && <span className="shrink-0">· chỉ xem</span>}
    </span>
  );
}
