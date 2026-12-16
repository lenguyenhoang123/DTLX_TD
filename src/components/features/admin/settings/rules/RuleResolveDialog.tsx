import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { StatusBadge } from '@/components/features/admin/common';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { useResolveRulePreview } from '@/api/endpoints/settings/settings';
import {
  ExamSessionType,
  RuleType,
  type RuleVersion,
} from '@/api/models';
import {
  effectiveRange,
  ruleAxes,
  RULE_LICENSE_CLASSES,
  RULE_STATUS_LABELS,
  RULE_STATUS_TONES,
  RULE_TYPE_LABELS,
  SESSION_TYPE_LABELS,
} from './rule-meta';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Dry-run resolver — trả version sẽ áp dụng cho context nhập vào.
 * 404 = không version nào khớp; 409 = ambiguous (kèm candidates). */
export function RuleResolveDialog({ open, onClose }: Props) {
  const resolve = useResolveRulePreview();
  const [form, setForm] = useState({
    rule_type: RuleType.EXAM_CONFIG as RuleType,
    license_class: '',
    source_class: '',
    campus_code: '',
    session_type: '' as '' | ExamSessionType,
    date: new Date().toISOString().slice(0, 10),
  });
  const [result, setResult] = useState<RuleVersion | null>(null);
  const [errMsg, setErrMsg] = useState('');

  const run = () => {
    setResult(null);
    setErrMsg('');
    resolve.mutate(
      {
        data: {
          rule_type: form.rule_type,
          date: form.date,
          license_class: form.license_class || null,
          source_class: form.source_class || null,
          campus_code: form.campus_code || null,
          session_type: (form.session_type || undefined) as
            | ExamSessionType
            | undefined,
        },
      },
      {
        onSuccess: (res) => setResult(res.data ?? null),
        onError: (err) => {
          const apiErr = toApiError(err);
          let extra = '';
          const det = apiErr.details;
          if (det && typeof det === 'object' && 'candidates' in det) {
            const c = (det as { candidates?: string[] }).candidates;
            if (c?.length) extra = ` — candidates: ${c.join(', ')}`;
          }
          setErrMsg(`${getErrorMessage(err)}${extra}`);
        },
      },
    );
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Kiểm tra áp dụng quy tắc"
      description="Dry-run resolver: cho biết version nào sẽ được áp dụng cho một ngữ cảnh (hạng, cơ sở, loại kỳ, ngày). Không thay đổi dữ liệu."
      pending={resolve.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button onClick={run} loading={resolve.isPending}>
            <Search className="mr-1.5 h-4 w-4" /> Chạy resolve
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loại quy tắc" required>
            <Select
              value={form.rule_type}
              onChange={(e) =>
                setForm({ ...form, rule_type: e.target.value as RuleType })
              }
            >
              {(Object.keys(RULE_TYPE_LABELS) as RuleType[]).map((t) => (
                <option key={t} value={t}>
                  {RULE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Ngày áp dụng"
            required
            hint="Resolver bắt buộc trục ngày — không dùng hôm nay làm mặc định"
          >
            <Input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
            />
          </Field>
          <Field label="Hạng đào tạo">
            <Select
              value={form.license_class}
              onChange={(e) =>
                setForm({ ...form, license_class: e.target.value })
              }
            >
              <option value="">—</option>
              {RULE_LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hạng nguồn">
            <Select
              value={form.source_class}
              onChange={(e) =>
                setForm({ ...form, source_class: e.target.value })
              }
            >
              <option value="">—</option>
              {RULE_LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cơ sở">
            <Input
              value={form.campus_code}
              onChange={(e) =>
                setForm({ ...form, campus_code: e.target.value })
              }
              placeholder="vd TA, BL"
            />
          </Field>
          <Field label="Loại kỳ">
            <Select
              value={form.session_type}
              onChange={(e) =>
                setForm({
                  ...form,
                  session_type: e.target.value as '' | ExamSessionType,
                })
              }
            >
              <option value="">—</option>
              {Object.values(ExamSessionType).map((s) => (
                <option key={s} value={s}>
                  {SESSION_TYPE_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {errMsg && (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-destructive">
            {errMsg}
          </p>
        )}
        {result && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3">
            <div className="mb-2 flex items-center gap-2">
              <StatusBadge
                label={RULE_STATUS_LABELS[result.status]}
                tone={RULE_STATUS_TONES[result.status]}
              />
              <span className="font-mono text-sm font-semibold">
                {result.version_code}
              </span>
            </div>
            <p className="text-sm">{ruleAxes(result)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Hiệu lực {effectiveRange(result)}
              {result.legal_ref ? ` · ${result.legal_ref}` : ''}
            </p>
          </div>
        )}
      </div>
    </FormDialog>
  );
}
