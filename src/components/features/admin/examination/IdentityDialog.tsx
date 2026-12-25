import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useIfMatchHeader } from '@/lib/if-match';
import { useUpdateCandidateIdentity } from '@/api/endpoints/examination/examination';
import { CandidateIdentityStatus } from '@/api/models/candidateIdentityStatus';
import type { ExamCandidateView, ExamSession } from '@/api/models';

const MAX_REASON_LENGTH = 500;

export function IdentityDialog({
  session,
  candidate,
  onClose,
}: {
  session: ExamSession | null;
  candidate: ExamCandidateView | null;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<CandidateIdentityStatus>(
    candidate?.identity_status ?? CandidateIdentityStatus.UNVERIFIED,
  );
  const [reason, setReason] = useState(candidate?.identity_reason ?? '');
  const ifMatch = useIfMatchHeader('exam_candidates', candidate?.id, candidate?.version, onClose);
  const update = useUpdateCandidateIdentity({ request: { headers: ifMatch.header } });
  const normalizedReason = reason.trim();
  const reasonError =
    status === CandidateIdentityStatus.FAILED && !normalizedReason
      ? 'Vui lòng nhập lý do không xác thực được.'
      : normalizedReason.length > MAX_REASON_LENGTH
        ? `Lý do không được vượt quá ${MAX_REASON_LENGTH} ký tự.`
        : undefined;

  if (!session || !candidate) return null;

  const submit = async () => {
    if (!session.id || !candidate.id || update.isPending || reasonError) return;
    try {
      await update.mutateAsync({
        id: session.id,
        cid: candidate.id,
        data: {
          status,
          reason: status === CandidateIdentityStatus.FAILED ? normalizedReason : undefined,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: [`/api/v1/exam-sessions/${session.id}/candidates`],
        }),
        queryClient.invalidateQueries({
          queryKey: [`/api/v1/exam-sessions/${session.id}`],
        }),
        queryClient.invalidateQueries({ queryKey: ['/api/v1/exam-sessions'] }),
      ]);
      toast.success('Đã cập nhật định danh thí sinh');
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <FormDialog
      open={!!candidate}
      onOpenChange={(open) => !open && onClose()}
      title={`Định danh — ${candidate.student_code ?? ''} ${candidate.full_name ?? ''}`}
      description="Ghi nhận kết quả đối chiếu định danh của thí sinh trong kỳ sát hạch."
      pending={update.isPending}
      className="max-w-md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>
            Đóng
          </Button>
          <Button onClick={() => void submit()} disabled={update.isPending || !!reasonError}>
            {update.isPending ? 'Đang lưu...' : 'Lưu định danh'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Trạng thái" required>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as CandidateIdentityStatus)}
          >
            <option value={CandidateIdentityStatus.UNVERIFIED}>Chưa xác thực</option>
            <option value={CandidateIdentityStatus.VERIFIED}>Đã xác thực</option>
            <option value={CandidateIdentityStatus.FAILED}>Chưa xác thực được</option>
          </Select>
        </Field>
        {status === CandidateIdentityStatus.FAILED && (
          <Field
            label="Lý do không xác thực được"
            required
            error={reasonError}
            hint={`${normalizedReason.length}/${MAX_REASON_LENGTH} ký tự`}
          >
            <Input
              value={reason}
              maxLength={MAX_REASON_LENGTH}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Nhập lý do sau khi đối chiếu giấy tờ"
            />
          </Field>
        )}
      </div>
    </FormDialog>
  );
}
