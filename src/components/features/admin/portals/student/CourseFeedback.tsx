import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { useSetSatisfaction } from '@/api/endpoints/enrollments/enrollments';
import type { GplxIssuanceInfo } from '@/types/gplx';
import type { Enrollment } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { PortalCard } from '@/components/features/admin/PortalPresentation';

const GPLX_TEXT: Record<string, string> = {
  DELIVERED: 'Đã bàn giao bằng lái',
  ISSUED: 'Đã có số GPLX, chờ nhận bằng',
};

/** Nhận bằng, đánh giá khoá học và luyện thi thử. */
export function CourseFeedback({ enrollment: e }: { enrollment: Enrollment }) {
  const save = useSetSatisfaction();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(e.satisfaction_score ?? 5);
  const gplx = (e.progress as Record<string, unknown> | undefined)?.gplx_issuance as GplxIssuanceInfo | undefined;
  const submit = async () => {
    try {
      await save.mutateAsync({ id: e.id!, data: { score } });
      toast.success('Đã gửi đánh giá');
      setOpen(false);
      await client.invalidateQueries();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  return (
    <PortalCard title={e.workflow_step === 9 ? 'Giấy phép lái xe và đánh giá' : 'Luyện thi và đánh giá'}>
      {e.workflow_step === 9 && (
        <p className="text-sm">
          {GPLX_TEXT[gplx?.status ?? ''] ?? 'Đạt sát hạch, đang chờ cấp GPLX'}
          {gplx?.license_no && <><br />Số GPLX: <b>{gplx.license_no}</b>{gplx.issued_date && ` · cấp ngày ${fmtDate(gplx.issued_date)}`}</>}
        </p>
      )}
      {(e.workflow_step ?? 0) >= 5 && (
        <p className="text-sm">Đánh giá khoá học: <b>{e.satisfaction_score != null ? `${e.satisfaction_score}/5` : 'chưa đánh giá'}</b></p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm"><Link to="/practice">Luyện thi thử</Link></Button>
        {(e.workflow_step ?? 0) >= 5 && (
          <Button variant="outline" size="sm" onClick={() => { setScore(e.satisfaction_score ?? 5); setOpen(true); }}>
            {e.satisfaction_score != null ? 'Sửa đánh giá' : 'Đánh giá'}
          </Button>
        )}
      </div>
      <FormDialog open={open} onOpenChange={setOpen} pending={save.isPending} title="Đánh giá mức độ hài lòng">
        <Field label="Điểm hài lòng" required>
          <Select value={score} onChange={(ev) => setScore(Number(ev.target.value))}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </Select>
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" disabled={save.isPending} onClick={() => setOpen(false)}>Huỷ</Button>
          <Button loading={save.isPending} onClick={() => void submit()}>Gửi đánh giá</Button>
        </div>
      </FormDialog>
    </PortalCard>
  );
}
