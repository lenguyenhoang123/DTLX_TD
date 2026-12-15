import { useState } from 'react';
import { type FormProps } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';
import { cn } from '@/lib/utils';

const MODELS = [
  {
    value: 'INDEPENDENT',
    label: 'INDEPENDENT — Trung tâm độc lập',
    desc: '12 vai trò: Chủ sở hữu, Giám đốc, Phòng ban và các role gắn đối tượng (NĐT, GV, học viên).',
  },
  {
    value: 'SCHOOL_ATTACHED',
    label: 'SCHOOL_ATTACHED — Trực thuộc trường',
    desc: '19 vai trò: thêm Ban giám hiệu (Hiệu trưởng/Phó HT theo cơ sở), tách tuyển sinh khỏi nghiệp vụ.',
  },
] as const;

export function OrgModelForm({ initial, onSave, pending, canManage }: FormProps) {
  const [model, setModel] = useState(String(initial.model ?? 'INDEPENDENT'));
  const [err, setErr] = useState('');
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setErr('');
        onSave({ model });
      }}
    >
      <p className="text-xs text-muted-foreground">
        Mô hình tổ chức quyết định bộ vai trò và cách phân quyền của toàn hệ thống. Backend từ
        chối chuyển đổi khi đã phát sinh dữ liệu nghiệp vụ (409) — key vắng mặc định INDEPENDENT.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {MODELS.map((m) => (
          <label
            key={m.value}
            className={cn(
              'cursor-pointer rounded-lg border p-3 transition-colors',
              model === m.value
                ? 'border-primary bg-primary/5'
                : 'border-input hover:bg-accent/40',
              !canManage && 'cursor-not-allowed opacity-60',
            )}
          >
            <div className="flex items-center gap-2">
              <input
                type="radio"
                name="org-model"
                value={m.value}
                checked={model === m.value}
                onChange={() => setModel(m.value)}
                disabled={!canManage}
              />
              <span className="text-sm font-semibold">{m.label}</span>
            </div>
            <p className="mt-1 pl-6 text-xs text-muted-foreground">{m.desc}</p>
          </label>
        ))}
      </div>
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
