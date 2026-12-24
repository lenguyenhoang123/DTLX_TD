import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import type { DocMetaEffectivenessStatus, DocMetaLegalStatus, DocMetaMilestonesItem } from '@/api/models';
import { DocMetaLegalStatus as Legal } from '@/api/models';
import { LICENSE_CLASSES, SUBJECT_OPTIONS } from '@/components/features/admin/documents/document-helpers';
import { type MetaFields } from '@/components/features/admin/documents/document-metadata';

/** Giá trị nội bộ của mục "Khác" trong danh sách môn — không lưu vào meta.subject. */
const SUBJECT_OTHER = '__other__';

const EFFECTIVENESS_LABELS: Record<DocMetaEffectivenessStatus, string> = {
  UNKNOWN: 'Chưa xác minh',
  EFFECTIVE: 'Còn hiệu lực',
  AMENDED: 'Đã sửa đổi/bổ sung',
  EXPIRED: 'Hết hiệu lực/bãi bỏ',
};

export function MetaFieldset({
  meta,
  onChange,
  isRegulation,
  canManage = true,
  canVerify = true,
  canMilestone = true,
  canReady = true,
}: {
  meta: MetaFields;
  onChange: (m: MetaFields) => void;
  isRegulation: boolean;
  /** CN-I05 — effective legal:* trên văn bản REGULATION; văn bản
   * thường mặc định true (đã gate document:write ở tầng trên). */
  canManage?: boolean;
  canVerify?: boolean;
  canMilestone?: boolean;
  canReady?: boolean;
}) {
  const set = (k: keyof MetaFields, v: string) => onChange({ ...meta, [k]: v });
  const setMilestone = (i: number, k: keyof DocMetaMilestonesItem, v: string | boolean) =>
    onChange({
      ...meta,
      milestones: meta.milestones.map((m, j) => (j === i ? { ...m, [k]: v } : m)),
    });
  const isListedSubject = (s: string) => (SUBJECT_OPTIONS as readonly string[]).includes(s);
  // Môn cũ ngoài danh sách: mở ở mục "Khác" và giữ nguyên chữ đã lưu trong meta.subject.
  const [subjectOther, setSubjectOther] = useState(
    () => meta.subject !== '' && !isListedSubject(meta.subject),
  );
  const showOtherSubject =
    subjectOther || (meta.subject !== '' && !isListedSubject(meta.subject));
  const changeSubject = (value: string) => {
    if (value === SUBJECT_OTHER) {
      setSubjectOther(true);
      // Đang ở một môn có sẵn thì xoá để nhập môn khác; đang là môn cũ ngoài
      // danh sách thì giữ nguyên chữ cũ, không mất dữ liệu khi lưu. Để trống
      // sau khi chọn "Khác" vẫn là chưa chọn môn, như ô nhập trước đây.
      if (meta.subject === '' || isListedSubject(meta.subject)) set('subject', '');
      return;
    }
    setSubjectOther(false);
    set('subject', value);
  };
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {!isRegulation && (
        <>
          <div className="space-y-2">
            <Field label="Môn học">
              <Select
                aria-label="Môn học"
                value={showOtherSubject ? SUBJECT_OTHER : meta.subject}
                onChange={(e) => changeSubject(e.target.value)}
              >
                <option value="">— Chưa chọn môn —</option>
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value={SUBJECT_OTHER}>Khác</option>
              </Select>
            </Field>
            {showOtherSubject && (
              <Field label="Tên môn khác">
                <Input
                  aria-label="Tên môn khác"
                  placeholder="Nhập tên môn"
                  value={meta.subject}
                  onChange={(e) => {
                    setSubjectOther(true);
                    set('subject', e.target.value);
                  }}
                />
              </Field>
            )}
          </div>
          <Field label="Hạng đào tạo">
            <Select
              value={meta.license_class}
              onChange={(e) => set('license_class', e.target.value)}
            >
              <option value="">— Không áp dụng —</option>
              {LICENSE_CLASSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
        </>
      )}
      {isRegulation && (
        <>
          <Field label="Số hiệu văn bản">
            <Input
              value={meta.doc_no}
              onChange={(e) => set('doc_no', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Cơ quan ban hành">
            <Input
              value={meta.issuing_authority}
              onChange={(e) => set('issuing_authority', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Nguồn tham chiếu">
            <Input
              value={meta.source}
              onChange={(e) => set('source', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Link bản chính thức">
            <Input
              type="url"
              placeholder="https://congbao.chinhphu.vn/…"
              value={meta.source_url}
              onChange={(e) => set('source_url', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Ngày ban hành">
            <Input
              type="date"
              value={meta.issued_date}
              onChange={(e) => set('issued_date', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Ngày hiệu lực">
            <Input
              type="date"
              value={meta.effective_date}
              onChange={(e) => set('effective_date', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field
            label="Tình trạng hiệu lực"
            hint="Theo dữ liệu đã xác minh — không suy diễn"
          >
            <Select
              value={meta.effectiveness_status}
              onChange={(e) =>
                set('effectiveness_status', e.target.value as DocMetaEffectivenessStatus)
              }
              disabled={!canVerify}
            >
              <option value="">— Mặc định (chưa xác minh) —</option>
              {Object.entries(EFFECTIVENESS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Trạng thái văn bản" hint="Mặc định: chưa xác nhận (tham khảo)">
            <Select
              value={meta.legal_status}
              onChange={(e) => set('legal_status', e.target.value as DocMetaLegalStatus)}
              disabled={!canVerify}
            >
              <option value="">— Mặc định —</option>
              <option value={Legal.UNVERIFIED}>Chưa xác nhận — tham khảo</option>
              <option value={Legal.VERIFIED}>Đã xác nhận</option>
            </Select>
          </Field>
          <Field label="Tóm tắt nội dung" className="sm:col-span-2">
            <Input
              value={meta.summary}
              onChange={(e) => set('summary', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <p className="text-sm font-medium">
              Mốc lộ trình triển khai
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                Ngày, nội dung, căn cứ, phụ trách, sẵn sàng
              </span>
            </p>
            {meta.milestones.map((ms, i) => (
              <div
                key={i}
                className="grid items-end gap-2 rounded-md border p-2 sm:grid-cols-[auto_1fr_1fr_1fr_auto_auto]"
              >
                <Field label="Ngày">
                  <Input
                    type="date"
                    value={ms.date ?? ''}
                    onChange={(e) => setMilestone(i, 'date', e.target.value)}
                    disabled={!canMilestone}
                  />
                </Field>
                <Field label="Nội dung">
                  <Input
                    value={ms.label ?? ''}
                    onChange={(e) => setMilestone(i, 'label', e.target.value)}
                    disabled={!canMilestone}
                  />
                </Field>
                <Field label="Căn cứ">
                  <Input
                    value={ms.basis ?? ''}
                    onChange={(e) => setMilestone(i, 'basis', e.target.value)}
                    disabled={!canMilestone}
                  />
                </Field>
                <Field label="Phụ trách">
                  <Input
                    value={ms.owner ?? ''}
                    onChange={(e) => setMilestone(i, 'owner', e.target.value)}
                    disabled={!canMilestone}
                  />
                </Field>
                <label className="flex items-center gap-1.5 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!ms.ready}
                    onChange={(e) => setMilestone(i, 'ready', e.target.checked)}
                    disabled={!canReady}
                  />
                  Sẵn sàng
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="ops-row-action"
                  aria-label="Xoá mốc"
                  disabled={!canMilestone}
                  onClick={() =>
                    onChange({ ...meta, milestones: meta.milestones.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 size={15} className="text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canMilestone}
              onClick={() =>
                onChange({
                  ...meta,
                  milestones: [...meta.milestones, { date: '', label: '', ready: false }],
                })
              }
            >
              <Plus size={14} /> Thêm mốc
            </Button>
          </div>
        </>
      )}
      {!isRegulation && (
        <Field label="Mô tả" className="sm:col-span-2">
          <Input
            value={meta.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </Field>
      )}
    </div>
  );
}
