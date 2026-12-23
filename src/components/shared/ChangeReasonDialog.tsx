import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { actionLabel, flattenAuditChanges, recordLabel } from '@/lib/audit-labels';
import {
  MAX_CHANGE_REASON_LENGTH,
  cancelChangeReason,
  submitChangeReason,
  useChangeReasonPrompt,
  type ChangeReasonPrompt,
} from '@/lib/change-reason';

/**
 * Hộp "Lý do thay đổi" gắn một lần ở gốc ứng dụng (xem AppProviders).
 * Nằm trên các hộp thoại đang mở và giữ hàng đợi do change-reason quản lý.
 */
export function ChangeReasonDialog() {
  const prompt = useChangeReasonPrompt();
  return (
    <FormDialog
      open={Boolean(prompt)}
      onOpenChange={(open) => {
        if (!open) cancelChangeReason();
      }}
      title="Lý do thay đổi"
      description="Lần sửa/xoá này được lưu vào lịch sử thay đổi. Nhập lý do để tiếp tục."
      className="z-[70] max-w-2xl"
      overlayClassName="z-[60]"
      onOpenAutoFocus={(event) => {
        // Bàn phím dùng được ngay: chuyển tiêu điểm vào ô Lý do thay vì nút đóng.
        event.preventDefault();
        document.getElementById('change-reason-input')?.focus();
      }}
    >
      {prompt && <ChangeReasonForm key={prompt.id} prompt={prompt} />}
    </FormDialog>
  );
}

function ChangeReasonForm({ prompt }: { prompt: ChangeReasonPrompt }) {
  const { details } = prompt;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const rows = useMemo(() => flattenAuditChanges(details.changes), [details.changes]);
  const deleting = (details.action ?? '').toUpperCase() === 'DELETE';
  const record = recordLabel(details.entity_type, details.entity_label);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do.');
      return;
    }
    if (!submitChangeReason(reason)) setError('Vui lòng nhập lý do.');
  };

  return (
    <form onSubmit={submit} className="ops-dialog-form space-y-4">
      <div className="space-y-1 rounded-md border bg-muted/30 p-3 text-sm">
        <p>
          <span className="text-muted-foreground">Đối tượng: </span>
          <b>{record}</b>
        </p>
        <p>
          <span className="text-muted-foreground">Hành động: </span>
          <b>{actionLabel(details.action)}</b>
        </p>
        {deleting && (
          <p className="text-destructive">
            Bạn đang xoá: {record}. Bản ghi chỉ bị ẩn và còn khôi phục được.
          </p>
        )}
      </div>

      {rows.length > 0 && (
        <div className="max-h-64 overflow-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b text-left">
                <th className="p-2 font-medium">Ô thay đổi</th>
                <th className="p-2 font-medium">Cũ → Mới</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.field}-${index}`} className="border-b last:border-none">
                  <td className="p-2 align-top font-medium">{row.label}</td>
                  <td className="p-2 align-top">
                    {row.old} → {row.new}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Field
        label="Lý do"
        required
        error={error}
        hint={`Bắt buộc. Tối đa ${MAX_CHANGE_REASON_LENGTH} ký tự.`}
      >
        <Input
          id="change-reason-input"
          value={reason}
          maxLength={MAX_CHANGE_REASON_LENGTH}
          autoFocus
          placeholder="Ví dụ: nộp giấy khám sức khoẻ mới"
          onChange={(event) => {
            setReason(event.target.value);
            if (error) setError('');
          }}
        />
      </Field>

      <div className="ops-dialog-actions">
        <Button type="button" variant="outline" onClick={() => cancelChangeReason()}>
          Huỷ
        </Button>
        <Button type="submit">Gửi lý do</Button>
      </div>
    </form>
  );
}
