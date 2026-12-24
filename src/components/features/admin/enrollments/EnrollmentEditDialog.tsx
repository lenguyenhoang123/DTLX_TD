import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useAuthStore } from '@/stores/auth';
import {
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';
import { useGetEnrollment, useUpdateEnrollment } from '@/api/endpoints/enrollments/enrollments';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import type { Enrollment } from '@/api/models';

export function EnrollmentEditDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useGetEnrollment(id);
  return <FormDialog open onOpenChange={(o) => !o && onClose()} title="Chỉnh sửa ghi danh">
    {detail.isPending ? <Loading label="Đang tải ghi danh..." /> : detail.isError || !detail.data?.data ?
      <p role="alert" className="text-sm text-destructive">{getErrorMessage(detail.error ?? new Error('Không có dữ liệu ghi danh.'))}</p> :
      <EnrollmentEditForm key={id} enrollment={detail.data.data} onClose={onClose} />}
  </FormDialog>;
}

export function EnrollmentEditForm({ enrollment, onClose }: { enrollment: Enrollment; onClose: () => void }) {
  const permissions = useAuthStore((s) => s.permissions);
  const role = useAuthStore((s) => s.user?.role);
  const canWrite = permissions.has('enrollment:write') &&
    !isEntityScopedRole(role) && !isAggregateOnlyRole(role);
  const canInstructor = permissions.has('instructor:read');
  const instructors = useListInstructors({ per_page: 100 }, { query: { enabled: canInstructor } });
  const ifMatch = useIfMatchHeader('enrollments', enrollment.id, enrollment.version, onClose);
  const update = useUpdateEnrollment({ request: { headers: ifMatch.header } });
  const lock = useRef(false);
  const [assigned, setAssigned] = useState(enrollment.instructor_id ?? '');
  const [contact, setContact] = useState(enrollment.contact_instructor_id ?? '');
  const [health, setHealth] = useState(enrollment.health_check_date?.slice(0, 10) ?? '');
  const [changedHealth, setChangedHealth] = useState(false);
  const [existingNo, setExistingNo] = useState(enrollment.existing_license_no ?? '');
  const [existingClass, setExistingClass] = useState(enrollment.existing_license_class ?? '');
  const [existingIssued, setExistingIssued] = useState(enrollment.existing_license_issued_at?.slice(0, 10) ?? '');
  const [existingExpires, setExistingExpires] = useState(enrollment.existing_license_expires_at?.slice(0, 10) ?? '');

  const origNo = enrollment.existing_license_no ?? '';
  const origClass = enrollment.existing_license_class ?? '';
  const origIssued = enrollment.existing_license_issued_at?.slice(0, 10) ?? '';
  const origExpires = enrollment.existing_license_expires_at?.slice(0, 10) ?? '';
  const changedGplx =
    existingNo.trim() !== origNo ||
    existingClass.trim() !== origClass ||
    existingIssued !== origIssued ||
    existingExpires !== origExpires;
  const invalidGplxDates = Boolean(existingIssued && existingExpires && existingExpires < existingIssued);
  const changed =
    (canInstructor && (assigned !== (enrollment.instructor_id ?? '') || contact !== (enrollment.contact_instructor_id ?? ''))) ||
    changedHealth ||
    changedGplx;
  const options = (current?: string | null) => <>
    <option value="">— Chưa phân công —</option>
    {current && !instructors.data?.data?.some((i) => i.id === current) && <option value={current}>Giáo viên hiện tại</option>}
    {(instructors.data?.data ?? []).map((i) => <option key={i.id} value={i.id}>{i.code} · {i.full_name}</option>)}
  </>;
  async function save() {
    if (!canWrite || !enrollment.id || !changed || invalidGplxDates || update.isPending || lock.current) return;
    lock.current = true;
    try {
      await update.mutateAsync({ id: enrollment.id, data: {
        ...(canInstructor && assigned !== (enrollment.instructor_id ?? '') ?
          assigned ? { instructor_id: assigned } : { clear_instructor: true } : {}),
        ...(canInstructor && contact !== (enrollment.contact_instructor_id ?? '') ?
          contact ? { contact_instructor_id: contact } : { clear_contact_instructor: true } : {}),
        ...(changedHealth && health ? { health_check_date: health } : {}),
        ...(existingNo.trim() !== origNo ? { existing_license_no: existingNo.trim() } : {}),
        ...(existingClass.trim() !== origClass ? { existing_license_class: existingClass.trim() } : {}),
        ...(existingIssued !== origIssued && existingIssued ? { existing_license_issued_at: existingIssued } : {}),
        ...(existingExpires !== origExpires && existingExpires ? { existing_license_expires_at: existingExpires } : {}),
      } });
      await queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/v1/students'] });
      await queryClient.invalidateQueries({ queryKey: [`/api/v1/enrollments/${enrollment.id}`] });
      if (enrollment.student_id) await queryClient.invalidateQueries({ queryKey: [`/api/v1/students/${enrollment.student_id}/enrollments`] });
      toast.success('Đã cập nhật thông tin ghi danh');
      onClose();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { lock.current = false; }
  }
  return <div className="space-y-3">
    <p className="text-sm text-muted-foreground">Chỉnh phân công giáo viên và hồ sơ học viên (ngày khám SK, GPLX đã có — phục vụ nâng hạng &amp; xuất Excel).</p>
    {canInstructor && (
      <fieldset disabled={update.isPending || !canWrite} className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
        <legend className="px-1 text-xs font-medium text-muted-foreground">Phân công giáo viên</legend>
        <Field label="Giáo viên phụ trách"><Select value={assigned} onChange={(e) => setAssigned(e.target.value)}>{options(enrollment.instructor_id)}</Select></Field>
        <Field label="Giáo viên liên hệ"><Select value={contact} onChange={(e) => setContact(e.target.value)}>{options(enrollment.contact_instructor_id)}</Select></Field>
      </fieldset>
    )}
    <fieldset disabled={update.isPending || !canWrite} className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:grid-cols-2">
      <legend className="px-1 text-xs font-medium text-muted-foreground">Hồ sơ học viên</legend>
      <Field label="Ngày khám sức khoẻ" className="sm:col-span-2"><Input type="date" value={health} onChange={(e) => { setHealth(e.target.value); setChangedHealth(e.target.value !== (enrollment.health_check_date?.slice(0, 10) ?? '')); }} /></Field>
      <Field label="Số GPLX đã có">
        <Input placeholder="VD: 790201234567" value={existingNo} onChange={(e) => setExistingNo(e.target.value)} />
      </Field>
      <Field label="Hạng GPLX đã có">
        <Input placeholder="VD: B, C1, C, D2..." value={existingClass} onChange={(e) => setExistingClass(e.target.value)} />
      </Field>
      <Field label="Ngày cấp GPLX đã có">
        <Input type="date" value={existingIssued} onChange={(e) => setExistingIssued(e.target.value)} />
      </Field>
      <Field label="Ngày hết hạn GPLX đã có">
        <Input type="date" value={existingExpires} onChange={(e) => setExistingExpires(e.target.value)} />
      </Field>
    </fieldset>
    {instructors.isError && <p role="alert" className="text-sm text-destructive">{getErrorMessage(instructors.error)}</p>}
    {changedHealth && !health && <p role="alert" className="text-sm text-destructive">Chưa có quy tắc xóa ngày khám sức khỏe; vui lòng nhập ngày hợp lệ.</p>}
    {invalidGplxDates && <p role="alert" className="text-sm text-destructive">Ngày hết hạn GPLX đã có không được nhỏ hơn ngày cấp.</p>}
    <div className="flex justify-end gap-2"><Button variant="outline" disabled={update.isPending} onClick={onClose}>Quay lại</Button>
      <Button disabled={!changed || !canWrite || (changedHealth && !health) || invalidGplxDates} loading={update.isPending} onClick={() => void save()}>Lưu thông tin</Button></div>
  </div>;
}
