import { useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { exportReconcile, useReconcileFinance } from '@/api/endpoints/finance/finance';
import type { ReconcileLeg } from '@/api/models';
import { MetricCard as StatCard } from '@/components/features/admin/MetricCard';
import { fmtMoney } from '@/components/features/admin/format';
import { downloadCsv } from '@/components/features/admin/download';
import { panel } from '@/components/features/admin/finance/finance-panel';

const LEG_LABELS: Record<string, string> = {
  submission: 'Phiếu nộp hồ sơ',
  exam_fee: 'Lệ phí sát hạch',
  graduation_fee: 'Lệ phí xét tốt nghiệp',
  practice_yard: 'Phí tập sân',
  vehicle_invoice: 'Hóa đơn phương tiện',
  exam_fee_remit: 'Nộp lệ phí cơ quan',
  other_out: 'Chi khác',
};

export function ReconcilePage() {
  const [recTab, setRecTab] = useState<'legs' | 'exam_fees'>('legs');
  const query = useReconcileFinance();
  const r = query.data?.data;
  const canExport = hasPermission(useAuthStore((s) => s.permissions), 'data:export');
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <div role="alert" className={panel}>
        <p className="text-sm">Không tải được dữ liệu đối soát.</p>
        <Button className="mt-3" onClick={() => query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  const legs = (r?.legs ?? []) as ReconcileLeg[];
  return (
    <div className="space-y-4">
      <div className={panel}>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Đối soát tài chính</h2>
            <p className="text-xs text-muted-foreground">
              Báo cáo đối chiếu số liệu thu chi giữa các phân hệ; mọi điều chỉnh đều được ghi nhận nhật ký.
            </p>
          </div>
          {canExport && (
            <Button
              variant="outline"

              onClick={async () => {
                try {
                  downloadCsv(await exportReconcile(), 'doi-soat-le-phi.csv');
                } catch (err) {
                  toast.error(getErrorMessage(err));
                }
              }}
            >
              <Download size={14} /> CSV lệ phí
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Tổng phải thu" value={fmtMoney(r?.total_expected)} />
          <StatCard label="Tổng thực thu" value={fmtMoney(r?.total_collected)} />
          <StatCard label="Công nợ" value={fmtMoney(r?.total_debt)} warn={(r?.total_debt ?? 0) > 0} />
          <StatCard label="Tổng phải chi" value={fmtMoney(r?.total_payable)} />
          <StatCard label="Đã duyệt" value={fmtMoney(r?.total_approved)} />
          <StatCard label="Thực chi" value={fmtMoney(r?.total_disbursed)} />
        </div>
      </div>
      {r?.exam_fees && (
        <Tabs
          label="Chi tiết đối soát"
          value={recTab}
          onChange={setRecTab}
          items={[
            { value: 'legs', label: 'Đối soát theo chân dữ liệu' },
            {
              value: 'exam_fees',
              label: `Đối soát lệ phí sát hạch${r.exam_fees.mismatched ? ` (${r.exam_fees.mismatched} lệch)` : ''}`,
            },
          ]}
        />
      )}
      {(!r?.exam_fees || recTab === 'legs') && (
        <div className={panel}>
          <h3 className="mb-3 font-semibold">Đối soát theo chân dữ liệu</h3>
          <div className="ops-mini-table"><table>
            <thead>
              <tr className="border-b text-left">
                <th className="p-2">Chân</th>
                <th className="p-2 text-right">Phải thu/chi</th>
                <th className="p-2 text-right">Đã ghi nhận</th>
                <th className="p-2 text-right">Chân 3 (GV giữ)</th>
                <th className="p-2 text-right">Chênh lệch</th>
              </tr>
            </thead>
            <tbody>
              {legs.map((l) => (
                <tr key={l.key} className="border-b last:border-none">
                  <td className="p-2">{LEG_LABELS[l.key ?? ''] ?? l.key}</td>
                  <td className="p-2 text-right">{fmtMoney(l.expected)}</td>
                  <td className="p-2 text-right">{fmtMoney(l.recorded)}</td>
                  <td className="p-2 text-right">
                    {l.key === 'practice_yard' ? fmtMoney(l.third_leg) : '—'}
                  </td>
                  <td className="p-2 text-right">
                    <span className={(l.outstanding ?? 0) !== 0 ? 'font-medium text-warning' : ''}>
                      {fmtMoney(l.outstanding)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
      {r?.exam_fees && recTab === 'exam_fees' && (
        <div className={panel}>
          <h3 className="mb-3 font-semibold">Đối soát lệ phí sát hạch (thí sinh ↔ sổ cái)</h3>
          <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Thí sinh" value={r.exam_fees.candidates ?? 0} />
            <StatCard label="Phải thu" value={fmtMoney(r.exam_fees.total_fee)} />
            <StatCard label="Lệ phí đã ghi nhận" value={fmtMoney(r.exam_fees.total_paid)} />
            <StatCard
              label="Bất nhất"
              value={r.exam_fees.mismatched ?? 0}
              warn={(r.exam_fees.mismatched ?? 0) > 0}
              hint={`Sổ cái lệ phí: ${fmtMoney(r.exam_fees.total_tx_sum)}`}
            />
          </div>
          {(r.exam_fees.rows ?? []).filter((x) => (x.mismatch ?? 0) !== 0).length > 0 && (
            <div className="ops-mini-table">
              <table>
              <thead>
                <tr className="border-b text-left">
                  <th className="p-1">Thí sinh</th>
                  <th className="p-1">Kỳ</th>
                  <th className="p-1 text-right">Đã thu thí sinh</th>
                  <th className="p-1 text-right">Sổ cái</th>
                  <th className="p-1 text-right">Lệch</th>
                </tr>
              </thead>
              <tbody>
                {(r.exam_fees.rows ?? [])
                  .filter((x) => (x.mismatch ?? 0) !== 0)
                  .map((x) => (
                    <tr key={x.candidate_id} className="border-b last:border-none">
                      <td className="p-1">
                        {x.student_code} — {x.full_name}
                      </td>
                      <td className="p-1">{x.session_code}</td>
                      <td className="p-1 text-right">{fmtMoney(x.fee_paid)}</td>
                      <td className="p-1 text-right">{fmtMoney(x.tx_sum)}</td>
                      <td className="p-1 text-right font-medium text-warning">
                        {fmtMoney(x.mismatch)}
                      </td>
                    </tr>
                  ))}
              </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================ Cảnh báo tài chính ============================
