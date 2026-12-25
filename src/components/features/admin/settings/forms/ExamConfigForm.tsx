import { useMemo, useState } from 'react';
import { Field, Input } from '@/components/shared/Field';
import { type FormProps } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';
import { applyScores, configuredExamClasses, readScores, SHARED_SCORES } from '../exam-scores';
import { useSettingClasses } from '../use-setting-classes';

/** Số của mẫu, chỉ gợi ý trong ô trống; không tự lưu. */
const THEORY: Record<string, string> = { B: '30/27', B1: '30/27', C1: '35/32' };
const THEORY_2027: Record<string, string> = {
  B: '50/45', B1: '50/45', C1: '60/54', C: '70/63', D1: '80/72', D2: '80/72', D: '80/72',
};

export function ExamConfigForm({ initial, onSave, pending, canManage }: FormProps) {
  const configured = useMemo(() => configuredExamClasses(initial), [initial]);
  const classes = useSettingClasses(configured);
  const saved = useMemo(() => readScores(initial, classes), [initial, classes]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const cell = (key: string, label: string, hint?: string) => (
    <Field key={key} label={label}>
      <Input
        value={draft[key] ?? saved[key] ?? ''}
        placeholder={hint}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
        disabled={!canManage}
      />
    </Field>
  );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const next = applyScores(initial, classes, draft);
        if ('error' in next) return setErr(next.error);
        setErr('');
        onSave(next.value);
      }}
    >
      <h3 className="font-semibold">Điểm tối đa / điểm đạt</h3>
      <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-5">
        {classes.map((cls) => cell(`LT:${cls}`, `Lý thuyết ${cls}`, THEORY[cls]))}
        {SHARED_SCORES.map(({ key, label, hint }) => cell(key, label, hint))}
        {classes.map((cls) => cell(`LT27:${cls}`, `Sát hạch LT ${cls} từ 01/3/2027`, THEORY_2027[cls]))}
      </div>
      <p className="text-xs text-muted-foreground">
        Ghi dạng tối đa/đạt, ví dụ 30/27. Kỳ sát hạch từ 01/3/2027 tự dùng ô “từ 01/3/2027”. Nguồn: Thông tư
        108/2026/TT-BCA ngày 29/6/2026, Điều 41 khoản 2 (áp dụng từ 01/3/2027) và Phụ lục III: lý thuyết hạng B 50
        câu/33 phút, đạt 45; C1 60 câu/40 phút, đạt 54; C 70 câu/47 phút, đạt 63; D1, D2, D 80 câu/53 phút, đạt 72; sa
        hình và đường trường thang 100, đạt 80. Đến hết 28/02/2027 vẫn áp dụng đề theo Thông tư 12/2025/TT-BCA (Điều 41
        khoản 6, Điều 42 khoản 2).
      </p>
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
