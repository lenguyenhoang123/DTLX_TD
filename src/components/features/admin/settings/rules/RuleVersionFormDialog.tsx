import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { useIfMatchHeader } from '@/lib/if-match';
import { queryClient } from '@/lib/query-client';
import {
  getListRuleVersionsQueryKey,
  useCreateRuleVersion,
  useUpdateRuleVersion,
} from '@/api/endpoints/settings/settings';
import {
  ExamSessionType,
  RuleType,
  type RuleVersion,
  type RuleVersionListResponse,
  type RuleVersionRequest,
} from '@/api/models';
import {
  PAYLOAD_HINTS,
  RULE_LICENSE_CLASSES,
  RULE_TYPE_LABELS,
  SESSION_TYPE_LABELS,
} from '@/components/features/admin/settings/rules/rule-meta';

const schema = z
  .object({
    rule_type: z.nativeEnum(RuleType),
    version_code: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập mã phiên bản')
      .max(50, 'Tối đa 50 ký tự'),
    effective_from: z.string().min(1, 'Bắt buộc ngày hiệu lực'),
    effective_to: z.string().nullable().optional(),
    license_class: z.string().nullable().optional(),
    source_class: z.string().nullable().optional(),
    campus_code: z.string().nullable().optional(),
    session_type: z.nativeEnum(ExamSessionType).nullable().optional(),
    legal_ref: z.string().max(300).nullable().optional(),
    payload_text: z.string().min(2, 'Vui lòng nhập nội dung quy tắc'),
  })
  .superRefine((v, ctx) => {
    try {
      const parsed = JSON.parse(v.payload_text) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload_text'],
          message: 'Nội dung quy tắc phải có dạng đối tượng JSON',
        });
      }
    } catch {
      ctx.addIssue({
        code: 'custom',
        path: ['payload_text'],
        message: 'JSON không hợp lệ',
      });
    }
    if (
      v.effective_to &&
      v.effective_from &&
      v.effective_to < v.effective_from
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['effective_to'],
        message: 'Phải sau ngày hiệu lực',
      });
    }
  });

type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Version đang sửa (DRAFT only); undefined = tạo mới. */
  editing?: RuleVersion | null;
}

export function RuleVersionFormDialog({ open, onClose, editing }: Props) {
  const create = useCreateRuleVersion();
  const ifMatch = useIfMatchHeader('rule_versions', editing?.id, editing?.version, onClose);
  const update = useUpdateRuleVersion({ request: { headers: ifMatch.header } });
  const [submitErr, setSubmitErr] = useState('');
  const isNew = !editing;

  const defaults = useMemo<Values>(
    () => ({
      rule_type: editing?.rule_type ?? RuleType.TRAINING_PROGRAM,
      version_code: editing?.version_code ?? '',
      effective_from: editing?.effective_from ?? '',
      effective_to: editing?.effective_to ?? '',
      license_class: editing?.license_class ?? '',
      source_class: editing?.source_class ?? '',
      campus_code: editing?.campus_code ?? '',
      session_type: editing?.session_type ?? null,
      legal_ref: editing?.legal_ref ?? '',
      payload_text: editing ? prettyPayload(editing) : '',
    }),
    [editing],
  );

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });

  useEffect(() => {
    if (open) {
      reset(defaults);
      setSubmitErr('');
    }
  }, [open, defaults, reset]);

  const pending = create.isPending || update.isPending;
  const ruleType = watch('rule_type');

  const onSubmit = handleSubmit((v) => {
    setSubmitErr('');
    if (!isNew && !ifMatch.header) {
      setSubmitErr('Không xác định được phiên bản quy tắc. Vui lòng tải lại danh sách.');
      return;
    }
    const payload = JSON.parse(v.payload_text) as Record<string, unknown>;
    const req: RuleVersionRequest = {
      rule_type: v.rule_type,
      version_code: v.version_code.trim(),
      effective_from: v.effective_from,
      effective_to: v.effective_to || null,
      license_class: v.license_class || null,
      source_class: v.source_class || null,
      campus_code: v.campus_code || null,
      session_type: (v.session_type || undefined) as
        | ExamSessionType
        | undefined,
      payload,
      legal_ref: v.legal_ref || null,
    };
    const onError = (err: unknown) => {
      const apiErr = toApiError(err);
      if (apiErr.code === 'VALIDATION_FAILED') {
        const details = apiErr.details as
          | { field?: string; message: string }[]
          | undefined;
        if (details?.length) {
          setSubmitErr(
            details.map((d) => `${d.field}: ${d.message}`).join(' · '),
          );
          return;
        }
      }
      if (apiErr.code === 'CONFLICT') {
        const det = apiErr.details;
        const cand =
          det && typeof det === 'object' && 'candidates' in det
            ? ` — candidates: ${(det as { candidates?: string[] }).candidates?.join(', ')}`
            : '';
        setSubmitErr(`${getErrorMessage(err)}${cand}`);
        return;
      }
      setSubmitErr(getErrorMessage(err));
    };
    if (isNew) {
      create.mutate(
        { data: req },
        {
          onSuccess: () => {
            void queryClient.invalidateQueries({
              queryKey: ['/api/v1/rule-versions'],
            });
            toast.success(`Đã tạo phiên bản ${v.version_code} (bản nháp)`);
            onClose();
          },
          onError,
        },
      );
    } else if (editing?.id) {
      update.mutate(
        { id: editing.id, data: req },
        {
          onSuccess: (response) => {
            const saved = response.data;
            const queryKey = getListRuleVersionsQueryKey();
            if (saved) {
              // Có thể bấm Sửa lại trước khi danh sách tải xong.
              queryClient.setQueriesData<RuleVersionListResponse>({ queryKey }, (previous) => {
                const items = previous?.data?.items;
                if (!items?.some((row) => row.id === saved.id)) return previous;
                return {
                  ...previous,
                  data: {
                    ...previous?.data,
                    items: items.map((row) =>
                      row.id === saved.id && (row.version ?? 0) <= (saved.version ?? 0) ? saved : row,
                    ),
                  },
                };
              });
            }
            void queryClient.invalidateQueries({ queryKey });
            toast.success(`Đã cập nhật ${v.version_code}`);
            onClose();
          },
          onError,
        },
      );
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? 'Tạo phiên bản quy tắc' : `Sửa ${editing?.version_code}`}
      description={
        isNew
          ? 'Phiên bản mới được lưu dưới dạng bản nháp và chỉ áp dụng sau khi xác minh.'
          : 'Chỉ sửa được bản nháp chưa áp dụng. Nếu đã áp dụng, hãy tạo phiên bản mới.'
      }
      pending={pending}
      validationSummary={submitErr || undefined}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Huỷ
          </Button>
          <Button type="submit" form="rule-version-form" loading={pending}>
            {isNew ? 'Tạo bản nháp' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <form
        id="rule-version-form"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loại quy tắc" required error={errors.rule_type?.message}>
            <Select
              value={ruleType}
              onChange={(e) => setValue('rule_type', e.target.value as RuleType)}
            >
              {(Object.keys(RULE_TYPE_LABELS) as RuleType[]).map((t) => (
                <option key={t} value={t}>
                  {RULE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Mã phiên bản"
            required
            error={errors.version_code?.message}
            hint="Duy nhất trong cùng loại quy tắc — vd TT38-2019-v1"
          >
            <Input {...register('version_code')} placeholder="vd TT38-v1" />
          </Field>
          <Field
            label="Hiệu lực từ"
            required
            error={errors.effective_from?.message}
          >
            <Input type="date" {...register('effective_from')} />
          </Field>
          <Field label="Hiệu lực đến" error={errors.effective_to?.message}>
            <Input type="date" {...register('effective_to')} />
          </Field>
          <Field label="Hạng đào tạo" hint="Trống = mọi hạng">
            <Select
              value={watch('license_class') ?? ''}
              onChange={(e) => setValue('license_class', e.target.value)}
            >
              <option value="">Mọi hạng</option>
              {RULE_LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hạng nguồn (nâng hạng)" hint="Trống = wildcard">
            <Select
              value={watch('source_class') ?? ''}
              onChange={(e) => setValue('source_class', e.target.value)}
            >
              <option value="">—</option>
              {RULE_LICENSE_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Cơ sở"
            hint="Mã cơ sở (admission campus) — trống = mọi cơ sở"
            error={errors.campus_code?.message}
          >
            <Input {...register('campus_code')} placeholder="vd TA, BL" />
          </Field>
          <Field label="Loại kỳ" hint="Chỉ áp dụng cho cấu hình kỳ sát hạch">
            <Select
              value={watch('session_type') ?? ''}
              onChange={(e) =>
                setValue(
                  'session_type',
                  (e.target.value || null) as ExamSessionType | null,
                )
              }
            >
              <option value="">Mọi loại kỳ</option>
              {Object.values(ExamSessionType).map((s) => (
                <option key={s} value={s}>
                  {SESSION_TYPE_LABELS[s]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field
          label="Căn cứ pháp lý"
          error={errors.legal_ref?.message}
          hint="Ví dụ Thông tư 38/2019/TT-BGTVT"
        >
          <Input {...register('legal_ref')} />
        </Field>
        <Field
          label="Nội dung quy tắc (định dạng JSON)"
          required
          error={errors.payload_text?.message}
          hint="Hồ sơ giữ nguyên nội dung quy tắc tại thời điểm áp dụng."
        >
          <div className="space-y-2">
            <textarea
              {...register('payload_text')}
              rows={12}
              spellCheck={false}
              className="w-full rounded-md border bg-background p-2 font-mono text-xs focus:border-primary focus:outline-none"
              placeholder={PAYLOAD_HINTS[ruleType]}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setValue('payload_text', PAYLOAD_HINTS[ruleType])}
            >
              Chèn mẫu {RULE_TYPE_LABELS[ruleType]}
            </Button>
          </div>
        </Field>
      </form>
    </FormDialog>
  );
}

function prettyPayload(v: RuleVersion): string {
  try {
    return JSON.stringify(v.payload ?? {}, null, 2);
  } catch {
    return '{}';
  }
}
