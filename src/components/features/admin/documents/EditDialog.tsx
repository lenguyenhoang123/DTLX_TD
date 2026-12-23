import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { useUpdateDocument } from '@/api/endpoints/documents/documents';
import type { DocMeta, Document } from '@/api/models';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { type MetaFields, metaFrom, metaPatch } from '@/components/features/admin/documents/document-metadata';
import { MetaFieldset } from '@/components/features/admin/documents/MetaFieldset';

export function EditDialog({
  doc,
  courseOptions,
  onOpenChange,
  onDone,
}: {
  doc: Document | null;
  courseOptions: { id: string; label: string }[];
  onOpenChange: (o: boolean) => void;
  onDone: () => void;
}) {
  const update = useUpdateDocument();
  // CN-I05: trên văn bản REGULATION, từng nhóm field cần quyền
  // legal:* riêng — văn bản thường giữ nguyên hành vi cũ.
  const permissions = useAuthStore((s) => s.permissions);
  const isRegulation = doc?.category === 'REGULATION';
  const canManage = hasPermission(permissions, 'legal:manage');
  const canVerify = hasPermission(permissions, 'legal:verify');
  const canMilestone = hasPermission(permissions, 'legal:milestone');
  const canReady = hasPermission(permissions, 'legal:ready');
  const canSubmit =
    !isRegulation || canManage || canVerify || canMilestone || canReady;
  const [title, setTitle] = useState(doc?.title ?? '');
  const [courseId, setCourseId] = useState(doc?.course_id ?? '');
  const [meta, setMeta] = useState<MetaFields>(() => metaFrom(doc?.meta));
  // Dialog mount sẵn với doc=null — re-init state mỗi lần chọn tài liệu khác.
  useEffect(() => {
    setTitle(doc?.title ?? '');
    setCourseId(doc?.course_id ?? '');
    setMeta(metaFrom(doc?.meta));
  }, [doc]);
  const submit = async () => {
    if (!doc?.id) return;
    try {
      const patch = metaPatch(meta);
      const cur = metaPatch(metaFrom(doc.meta));
      const changed: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch))
        if (JSON.stringify(v) !== JSON.stringify(cur[k])) changed[k] = v;
      for (const k of Object.keys(cur)) if (!(k in patch)) changed[k] = null;
      await update.mutateAsync({
        id: doc.id,
        data: {
          ...(title.trim() && title !== doc.title ? { title: title.trim() } : {}),
          ...(courseId !== (doc.course_id ?? '')
            ? courseId
              ? { course_id: courseId }
              : { clear_course: true }
            : {}),
          ...(Object.keys(changed).length ? { meta: changed as DocMeta } : {}),
        },
      });
      toast.success('Đã cập nhật tài liệu');
      onDone();
      onOpenChange(false);
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };
  return (
    <FormDialog
      open={!!doc}
      onOpenChange={onOpenChange}
      pending={update.isPending}
      title={`Chỉnh sửa — ${doc?.title ?? ''}`}
      description="PATCH theo field — trường để trống giữ nguyên giá trị cũ."
    >
      <div className="space-y-3 p-1">
        <Field label="Tên tài liệu" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isRegulation && !canManage}
          />
        </Field>
        {!isRegulation && (
          <Field label="Khóa học" hint="Để trống + lưu = chuyển về dùng chung">
            <Select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              <option value="">— Dùng chung —</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <MetaFieldset
          meta={meta}
          onChange={setMeta}
          isRegulation={isRegulation}
          canManage={!isRegulation || canManage}
          canVerify={!isRegulation || canVerify}
          canMilestone={!isRegulation || canMilestone}
          canReady={!isRegulation || canReady || canMilestone}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={update.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} loading={update.isPending} disabled={!canSubmit}>
            {update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
