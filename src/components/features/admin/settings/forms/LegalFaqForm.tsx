import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { type FormProps, type JsonMap } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

/** 7 nhóm chủ đề cố định theo đặc tả CN-I05 — BE từ chối code khác. */
const TOPIC_CODES = [
  'identity_camera',
  'training_program',
  'license_upgrade',
  'vehicles_instructors',
  'records_archive',
  'exam',
  'petition',
] as const;

const TOPIC_HINTS: Record<(typeof TOPIC_CODES)[number], string> = {
  identity_camera: 'Định danh và camera',
  training_program: 'Chương trình đào tạo',
  license_upgrade: 'Nâng hạng',
  vehicles_instructors: 'Xe và giáo viên',
  records_archive: 'Hồ sơ và lưu trữ',
  exam: 'Sát hạch',
  petition: 'Kiến nghị',
};

interface FaqItem {
  q: string;
  a: string;
  verified: boolean;
}

interface FaqTopic {
  code: string;
  label: string;
  items: FaqItem[];
}

function parseTopics(initial: JsonMap): FaqTopic[] {
  const raw = initial.topics;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is JsonMap => !!t && typeof t === 'object')
    .map((t) => ({
      code: typeof t.code === 'string' ? t.code : '',
      label: typeof t.label === 'string' ? t.label : '',
      items: Array.isArray(t.items)
        ? t.items
            .filter((i): i is JsonMap => !!i && typeof i === 'object')
            .map((i) => ({
              q: typeof i.q === 'string' ? i.q : '',
              a: typeof i.a === 'string' ? i.a : '',
              verified: i.verified === true,
            }))
        : [],
    }));
}

export function LegalFaqForm({ initial, onSave, pending, canManage }: FormProps) {
  const [topics, setTopics] = useState<FaqTopic[]>(() => parseTopics(initial));
  const [err, setErr] = useState('');

  const patchTopic = (i: number, k: keyof FaqTopic, v: unknown) =>
    setTopics((ts) => ts.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  const patchItem = (ti: number, ii: number, k: keyof FaqItem, v: string | boolean) =>
    setTopics((ts) =>
      ts.map((t, j) =>
        j === ti
          ? { ...t, items: t.items.map((it, k2) => (k2 === ii ? { ...it, [k]: v } : it)) }
          : t,
      ),
    );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const filled = topics.filter((t) => t.code);
        for (const t of filled) {
          if (!t.label.trim()) {
            setErr('Mỗi chủ đề cần tên hiển thị.');
            return;
          }
          for (const it of t.items) {
            if (!it.q.trim() || !it.a.trim()) {
              setErr('Câu hỏi và trả lời không được để trống.');
              return;
            }
          }
        }
        setErr('');
        onSave({
          topics: filled.map((t) => ({
            code: t.code,
            label: t.label.trim(),
            items: t.items.map((it) => ({
              q: it.q.trim(),
              a: it.a.trim(),
              verified: it.verified,
            })),
          })),
        });
      }}
    >
      <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        Chủ đề giới hạn 7 mã cố định (theo đặc tả). "Đã xác nhận" đánh dấu nội dung đã kiểm
        chứng pháp lý; nội dung chưa xác nhận chỉ mang tính tham khảo.
      </p>
      {topics.map((t, ti) => (
        <div key={ti} className="space-y-2 rounded-md border p-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Field label="Chủ đề" required>
              <Select
                value={t.code}
                onChange={(e) =>
                  setTopics((ts) =>
                    ts.map((x, j) =>
                      j === ti
                        ? {
                            ...x,
                            code: e.target.value,
                            label:
                              x.label ||
                              TOPIC_HINTS[e.target.value as keyof typeof TOPIC_HINTS] ||
                              '',
                          }
                        : x,
                    ),
                  )
                }
                disabled={!canManage}
              >
                <option value="">— Chọn chủ đề —</option>
                {TOPIC_CODES.filter(
                  (c) => c === t.code || !topics.some((x) => x.code === c),
                ).map((c) => (
                  <option key={c} value={c}>
                    {TOPIC_HINTS[c]} ({c})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tên hiển thị" required>
              <Input
                value={t.label}
                onChange={(e) => patchTopic(ti, 'label', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                className="ops-row-action self-end"
                aria-label="Xoá chủ đề"
                onClick={() => setTopics((ts) => ts.filter((_, j) => j !== ti))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
          {t.items.map((it, ii) => (
            <div key={ii} className="grid gap-2 rounded border border-dashed p-2 sm:grid-cols-[1fr_1fr_auto_auto]">
              <Field label="Câu hỏi">
                <Input
                  value={it.q}
                  onChange={(e) => patchItem(ti, ii, 'q', e.target.value)}
                  disabled={!canManage}
                />
              </Field>
              <Field label="Trả lời">
                <Input
                  value={it.a}
                  onChange={(e) => patchItem(ti, ii, 'a', e.target.value)}
                  disabled={!canManage}
                />
              </Field>
              <label className="flex items-center gap-1.5 self-end pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={it.verified}
                  onChange={(e) => patchItem(ti, ii, 'verified', e.target.checked)}
                  disabled={!canManage}
                />
                Đã xác nhận
              </label>
              {canManage && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="ops-row-action self-end"
                  aria-label="Xoá câu hỏi"
                  onClick={() =>
                    patchTopic(
                      ti,
                      'items',
                      t.items.filter((_, j) => j !== ii),
                    )
                  }
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                patchTopic(ti, 'items', [...t.items, { q: '', a: '', verified: false }])
              }
            >
              <Plus className="h-4 w-4" /> Thêm câu hỏi
            </Button>
          )}
        </div>
      ))}
      {canManage && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setTopics((ts) => [...ts, { code: '', label: '', items: [] }])}
        >
          <Plus className="h-4 w-4" /> Thêm chủ đề
        </Button>
      )}
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
