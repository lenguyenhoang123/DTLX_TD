import { useState } from 'react';
import { customInstance } from '@/api/mutator/custom-instance';
import { DetailRow } from '@/components/features/admin/common';
import { Button } from '@/components/ui/button';
import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useAuthStore } from '@/stores/auth';
import { useOrgModel } from '@/auth/org-meta';
import { getErrorMessage } from '@/utils/error';

type Identity = { cccd_number?: string | null; phone?: string | null };

export function StudentIdentityDetails({ studentId, cccd_number, phone, admission = false }: Identity & {
  studentId: string;
  admission?: boolean;
}) {
  const model = useOrgModel();
  const perms = useAuthStore((state) => state.permissions);
  const canReveal = admission && model === 'SCHOOL_ATTACHED'
    ? perms.has('admission:read') && perms.has('admission:write')
    : perms.has('student:read') && perms.has('student:manage');
  const [identity, setIdentity] = useState<Identity>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const visible = canReveal ? identity : undefined;

  async function reveal() {
    setPending(true);
    setError('');
    try {
      const response = await customInstance<{ data: Identity }>({
        url: `/api/v1/${admission ? 'admissions' : 'students'}/${encodeURIComponent(studentId)}/identity-view`,
        method: 'POST',
      });
      setIdentity(response.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <DetailRow label="Số căn cước">{visible ? (visible.cccd_number ?? '—') : maskStudentIdentity(cccd_number)}</DetailRow>
      <DetailRow label="Điện thoại">{visible ? (visible.phone ?? '—') : maskStudentIdentity(phone)}</DetailRow>
      {canReveal && (cccd_number || phone) && (
        <DetailRow label="Thông tin cá nhân">
          <Button type="button" size="sm" variant="outline" disabled={pending}
            onClick={() => visible ? setIdentity(undefined) : void reveal()}>
            {pending ? 'Đang mở…' : visible ? 'Che lại' : 'Xem đủ'}
          </Button>
        </DetailRow>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </>
  );
}
