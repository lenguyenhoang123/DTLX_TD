import { useState } from 'react';
import { Field, Input } from '@/components/shared/Field';
import { isReadOnlyRole, ROLE_LABELS } from '@/auth/permissions';
import { useOrgModel } from '@/auth/org-meta';
import { UserRole } from '@/api/models';
import { type FormProps } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';
import { fmtMoney } from '@/components/features/admin/format';
import { buildLimits, thresholdText } from '../spending-threshold';

export function SpendingLimitsForm({ initial, onSave, pending, canManage }: FormProps) {
  const school = useOrgModel() === 'SCHOOL_ATTACHED';
  const [topRole, inactiveRole] = school ? ([UserRole.PRINCIPAL, UserRole.OWNER] as const) : ([UserRole.OWNER, UserRole.PRINCIPAL] as const);
  const topName = school ? 'Hiệu trưởng' : 'Chủ sở hữu';
  const [director, setDirector] = useState(() => thresholdText(initial, UserRole.ACCOUNTANT));
  const [top, setTop] = useState(() => thresholdText(initial, UserRole.DIRECTOR));
  // Hạn mức riêng đã lưu cho vai trò khác: vẫn hiện để biết đang có hiệu lực.
  const [others, setOthers] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(initial)
      .filter(([role]) => ![UserRole.ACCOUNTANT, UserRole.DIRECTOR, inactiveRole].some((r) => r === role) && !isReadOnlyRole(role))
      .map(([role, amount]) => [role, String(amount ?? '')])));
  const [err, setErr] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const next = buildLimits(initial, { director, top }, others, topRole);
        if ('error' in next) return setErr(next.error);
        setErr('');
        onSave(next.value);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Từ mức này cần Giám đốc duyệt"
          hint={Number(director) > 0 ? `Khoản đúng ${fmtMoney(Number(director))} đã phải chờ Giám đốc duyệt.` : 'Để trống: mọi khoản kế toán lập đều chờ duyệt.'}>
          <Input type="number" min={1} value={director} onChange={(e) => setDirector(e.target.value)} disabled={!canManage} />
        </Field>
        <Field label={`Từ mức này cần ${topName} duyệt`}
          hint={Number(top) > 0 ? `Khoản đúng ${fmtMoney(Number(top))} đã phải trình ${topName}.` : undefined}>
          <Input type="number" min={1} value={top} onChange={(e) => setTop(e.target.value)} disabled={!canManage} />
        </Field>
      </div>
      {Object.keys(others).length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {Object.entries(others).map(([role, amount]) => (
            <Field key={role} label={`${ROLE_LABELS[role as UserRole] ?? 'Vai trò khác'}: tự duyệt tới mức`}>
              <Input type="number" min={0} value={amount}
                onChange={(e) => setOthers((o) => ({ ...o, [role]: e.target.value }))} disabled={!canManage} />
            </Field>
          ))}
        </div>
      )}
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
