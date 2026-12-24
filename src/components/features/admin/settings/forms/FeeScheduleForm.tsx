import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { Loading } from '@/components/shared/Feedback';
import { toApiError } from '@/lib/api-error';
import { useIfMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { getGetSettingQueryKey, useGetSetting, useUpsertSetting } from '@/api/endpoints/settings/settings';
import { type JsonMap, type FormProps } from '@/components/features/admin/settings/settings-meta';
import { canCreateSetting } from '@/components/features/admin/settings/setting-write';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';
import {
  buildFees, COMBO_FEES, comboLabel, COMBOS, configuredSlipClasses, feeCells, MAIN_FEES, newFeeCode, otherFees,
  readFees, SLIP_FEES, YARD_CODE,
} from '../fee-table';
import { useSettingClasses } from '../use-setting-classes';

const asMap = (v: unknown): JsonMap => (v && typeof v === 'object' && !Array.isArray(v) ? (v as JsonMap) : {});

/** Mã tập sân và vài mã lệ phí được trỏ trong exam.config nên phải đọc xong mới dựng bảng. */
export function FeeScheduleForm(props: FormProps) {
  const exam = useGetSetting('exam.config', { query: { retry: false } });
  if (!exam.isFetchedAfterMount) return <Loading label="Đang tải biểu phí..." />;
  const refreshError = exam.isError && toApiError(exam.error).status !== 404;
  if (refreshError && !exam.data)
    return <p role="alert" className="text-sm text-destructive">{getErrorMessage(exam.error)}</p>;
  return (
    <>
      {refreshError && <p role="alert" className="mb-2 text-sm text-destructive">{getErrorMessage(exam.error)}</p>}
      <FeeTables {...props} exam={asMap(exam.data?.data?.value)} examRow={exam.data?.data} />
    </>
  );
}

function FeeTables({ initial, onSave, pending, canManage, exam, examRow }: FormProps & {
  exam: JsonMap;
  examRow?: { id?: string; version?: number };
}) {
  const configured = useMemo(() => configuredSlipClasses(initial), [initial]);
  const classes = useSettingClasses(configured);
  const feeCodes = asMap(exam.fee_codes);
  const cells = feeCells(initial, feeCodes, classes);
  const saved = readFees(initial, cells);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [others, setOthers] = useState(() => otherFees(initial, cells));
  const [err, setErr] = useState('');
  const examMatch = useIfMatchHeader('settings', examRow?.id, examRow?.version);
  const upsert = useUpsertSetting({ request: { headers: examMatch.header } });

  const input = (key: string, label?: string) => (
    <Input
      type="number"
      min={0}
      aria-label={label}
      className={label ? 'w-28' : undefined}
      value={draft[key] ?? saved[key] ?? ''}
      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
      disabled={!canManage}
    />
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = buildFees(initial, cells, draft, others);
    if ('error' in next) return setErr(next.error);
    setErr('');
    if (YARD_CODE in next.value && !feeCodes.yard) {
      // Máy chủ chỉ tính tiền giờ tập khi exam.config trỏ tới mã này.
      try {
        if (!examMatch.header && !(await canCreateSetting('exam.config', 'Cấu hình kỳ thi'))) return;
        const response = await upsert.mutateAsync({
          key: 'exam.config',
          data: { value: { ...exam, passing_scores: exam.passing_scores ?? {}, fee_codes: { ...feeCodes, yard: YARD_CODE } } },
        });
        examMatch.adopt(response.data?.version, response.data?.id);
        void queryClient.invalidateQueries({ queryKey: getGetSettingQueryKey('exam.config') });
      } catch (error) {
        toast.error(getErrorMessage(error));
        return;
      }
    }
    onSave(next.value);
  };
  const patch = (i: number, change: { name?: string; amount?: string }) =>
    setOthers((rows) => rows.map((r, j) => (j === i ? { ...r, ...change } : r)));

  return (
    <form className="space-y-5" onSubmit={(e) => void submit(e)}>
      <div className="space-y-3">
        <h3 className="font-semibold">Lệ phí sát hạch, thi lại (thu hộ)</h3>
        <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-4">
          {MAIN_FEES.map(({ key, label }) => <Field key={key} label={label}>{input(key)}</Field>)}
        </div>
        <div className="ops-data-table"><div className="ops-table-scroll">
          <table>
            <thead>
              <tr><th>Phần còn phải thi</th>{COMBOS.map((c) => <th key={c}>{comboLabel(c)}</th>)}</tr>
            </thead>
            <tbody>
              {COMBO_FEES.map(({ key, label }) => (
                <tr key={key}>
                  <td>{label}</td>
                  {COMBOS.map((c) => <td key={c}>{input(`${key}:${c}`, `${label} ${comboLabel(c)}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      </div>
      <div className="space-y-3">
        <h3 className="font-semibold">Biểu phí phiếu nộp hồ sơ (mỗi học viên)</h3>
        <div className="ops-data-table"><div className="ops-table-scroll">
          <table>
            <thead>
              <tr><th>Hạng</th>{SLIP_FEES.map(({ key, label }) => <th key={key}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {classes.map((cls) => (
                <tr key={cls}>
                  <td><b>{cls}</b></td>
                  {SLIP_FEES.map(({ key, label }) => <td key={key}>{input(`${key}:${cls}`, `${label} hạng ${cls}`)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      </div>
      <div className="space-y-3">
        {others.length > 0 && <h3 className="font-semibold">Khoản khác</h3>}
        {others.map((r, i) => (
          <div key={r.code} className="grid grid-cols-[1fr_12rem_auto] items-end gap-3">
            <Field label="Tên khoản phí" required>
              <Input value={r.name} onChange={(e) => patch(i, { name: e.target.value })} disabled={!canManage} />
            </Field>
            <Field label="Số tiền (đồng)">
              <Input type="number" min={0} value={r.amount} onChange={(e) => patch(i, { amount: e.target.value })} disabled={!canManage} />
            </Field>
            {canManage && (
              <Button type="button" variant="ghost" className="ops-row-action" aria-label={`Xoá khoản ${r.name}`}
                onClick={() => setOthers((rows) => rows.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {canManage && (
          <Button type="button" variant="outline"
            onClick={() => setOthers((rows) => [...rows, {
              code: newFeeCode([...Object.keys(initial), ...rows.map((r) => r.code)]), name: '', amount: '',
            }])}>
            <Plus className="h-4 w-4" /> Thêm khoản phí
          </Button>
        )}
      </div>
      <FormFooter err={err} pending={pending || upsert.isPending} canManage={canManage} />
    </form>
  );
}
