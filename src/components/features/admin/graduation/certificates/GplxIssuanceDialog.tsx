import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useUpdateEnrollmentGplx } from '@/api/endpoints/enrollments/enrollments';
import type { GplxIssuanceInfo } from '@/types/gplx';
import { todayInVietnam } from '@/components/features/admin/courses/quota/allocation-course-selection';

type GplxStatus = 'WAITING_ISSUANCE' | 'ISSUED' | 'DELIVERED';

export function validateGplxIssuance({
  status,
  licenseNo,
  issuedDate,
  deliveredDate,
  today = todayInVietnam(),
}: {
  status: GplxStatus;
  licenseNo: string;
  issuedDate: string;
  deliveredDate: string;
  today?: string;
}): string | undefined {
  if ((status === 'ISSUED' || status === 'DELIVERED') && !licenseNo.trim()) {
    return 'Vui lòng nhập số GPLX.';
  }
  if ((status === 'ISSUED' || status === 'DELIVERED') && !issuedDate) {
    return 'Vui lòng nhập ngày cấp GPLX.';
  }
  if (issuedDate && issuedDate > today) {
    return 'Ngày cấp GPLX không được ở tương lai theo giờ Việt Nam.';
  }
  if (deliveredDate && !issuedDate) {
    return 'Vui lòng nhập ngày cấp GPLX trước ngày bàn giao.';
  }
  if (deliveredDate && issuedDate && deliveredDate < issuedDate) {
    return 'Ngày bàn giao bằng không được trước ngày cấp GPLX.';
  }
  return undefined;
}

export function GplxIssuanceDialog({
  target,
  initial,
  onClose,
  courseId,
}: {
  target: { enrollment_id: string; student_code?: string; full_name?: string } | null;
  initial?: GplxIssuanceInfo;
  onClose: () => void;
  courseId: string;
}) {
  const [status, setStatus] = useState<GplxStatus>(initial?.status ?? 'ISSUED');
  const [licenseNo, setLicenseNo] = useState(initial?.license_no ?? '');
  const [issuedDate, setIssuedDate] = useState(initial?.issued_date ?? '');
  const [deliveredDate, setDeliveredDate] = useState(initial?.delivered_date ?? '');
  const [digital, setDigital] = useState(initial?.digital ?? false);
  const [receiverName, setReceiverName] = useState(
    initial?.receiver_name ?? target?.full_name ?? '',
  );
  const [archiveCode, setArchiveCode] = useState(initial?.archive_code ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const update = useUpdateEnrollmentGplx();

  if (!target) return null;

  const submit = async () => {
    const validationError = validateGplxIssuance({
      status,
      licenseNo,
      issuedDate,
      deliveredDate,
    });
    if (validationError) {
      toast.error(validationError);
      return;
    }
    try {
      await update.mutateAsync({
        id: target.enrollment_id,
        data: {
          status,
          license_no: licenseNo || undefined,
          issued_date: issuedDate || undefined,
          delivered_date: deliveredDate || (status === 'DELIVERED' ? todayInVietnam() : undefined),
          digital,
          receiver_name: receiverName || undefined,
          archive_code: archiveCode || undefined,
          note: note || undefined,
        },
      });
      toast.success('Đã cập nhật trạng thái cấp phát GPLX & lưu trữ');
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      void queryClient.invalidateQueries({
        queryKey: [`/api/v1/courses/${courseId}/certificates`],
      });
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!target}
      onOpenChange={(o) => !o && onClose()}
      title={`Cấp phát GPLX & lưu trữ — ${target.student_code ?? ''} ${target.full_name ?? ''}`}
      description="Theo dõi giai đoạn sau khi học viên Đạt sát hạch: nhận số GPLX từ Sở, bàn giao bằng cho học viên/NĐT và đóng gói lưu trữ hồ sơ gốc."
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Trạng thái" required>
          <Select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as GplxStatus)
            }
          >
            <option value="WAITING_ISSUANCE">Chờ cấp GPLX</option>
            <option value="ISSUED">Đã có số GPLX (chờ trả bằng)</option>
            <option value="DELIVERED">Đã trả bằng & lưu trữ hồ sơ</option>
          </Select>
        </Field>
        <label className="col-span-2 flex items-center gap-2 text-sm font-medium">
          <Input
            type="checkbox"
            checked={digital}
            onChange={(e) => setDigital(e.target.checked)}
            className="h-4 w-4"
          />
          Đã có bản điện tử
        </label>
        <Field
          label="Số GPLX"
          required={status !== 'WAITING_ISSUANCE'}
          hint="Bắt buộc khi Đã cấp / Đã trả bằng"
        >
          <Input
            value={licenseNo}
            maxLength={50}
            onChange={(e) => setLicenseNo(e.target.value)}
            placeholder="VD: 790249182736"
          />
        </Field>
        <Field label="Ngày cấp GPLX" required={status !== 'WAITING_ISSUANCE'}>
          <Input
            type="date"
            value={issuedDate}
            onChange={(e) => setIssuedDate(e.target.value)}
          />
        </Field>
        <Field label="Ngày bàn giao bằng">
          <Input
            type="date"
            value={deliveredDate}
            onChange={(e) => setDeliveredDate(e.target.value)}
          />
        </Field>
        <Field label="Người nhận bằng">
          <Input
            value={receiverName}
            maxLength={150}
            onChange={(e) => setReceiverName(e.target.value)}
            placeholder="Học viên hoặc đại diện NĐT"
          />
        </Field>
        <Field label="Mã hộp / tủ lưu trữ hồ sơ">
          <Input
            value={archiveCode}
            maxLength={80}
            onChange={(e) => setArchiveCode(e.target.value)}
            placeholder="VD: TU-B2-2026-H04"
          />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="Ghi chú bàn giao">
          <Input
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ghi chú biên bản trả bằng / đối chiếu CCCD..."
          />
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Đóng
        </Button>
        <Button onClick={() => void submit()} disabled={update.isPending}>
          {update.isPending ? 'Đang lưu...' : 'Lưu cập nhật'}
        </Button>
      </div>
    </FormDialog>
  );
}
