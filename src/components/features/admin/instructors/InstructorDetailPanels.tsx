import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { downloadInstructorDocument, getGetInstructorQueryKey, getListInstructorsQueryKey, useUpdateInstructor, useUploadInstructorDocument } from '@/api/endpoints/instructors/instructors';
import type { DocEntry, Instructor } from '@/api/models';
import { fmtDateTime } from '@/components/features/admin/format';
import { DocumentsPanel, INSTRUCTOR_DOC_SLOTS } from '@/components/features/admin/DocumentsPanel';
import { EntityPhoto } from '@/components/features/admin/EntityPhoto';

export function InstructorPhoto({
  instructorId,
  photo,
}: {
  instructorId: string;
  photo?: DocEntry;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const canUpload =
    hasPermission(permissions, 'instructor:manage') || hasPermission(permissions, 'document:write');
  const upload = useUploadInstructorDocument();

  return (
    <EntityPhoto
      photo={photo}
      label="Ảnh giáo viên"
      canUpload={canUpload}
      uploading={upload.isPending}
      resolveViewUrl={async () => {
        const res = await downloadInstructorDocument(instructorId, 'photo', { view: 'inline' });
        return res.data?.url;
      }}
      onUpload={(file) => {
        if (upload.isPending) return;
        upload.mutate(
          { id: instructorId, data: { file, doc_type: 'photo' } },
          {
            onSuccess: () => {
              void queryClient.invalidateQueries({
                queryKey: getGetInstructorQueryKey(instructorId),
              });
              void queryClient.invalidateQueries({
                queryKey: getListInstructorsQueryKey(),
              });
              toast.success('Đã cập nhật ảnh giáo viên');
            },
            onError: (err) => toast.error(getErrorMessage(err)),
          },
        );
      }}
    />
  );
}

export function InstructorDocuments({
  instructorId,
  documents,
}: {
  instructorId: string;
  documents: Instructor['documents'];
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const canUpload =
    hasPermission(permissions, 'instructor:manage') || hasPermission(permissions, 'document:write');
  const upload = useUploadInstructorDocument();
  const [downloading, setDownloading] = useState<string | null>(null);

  return (
    <DocumentsPanel
      documents={documents}
      slots={INSTRUCTOR_DOC_SLOTS}
      canUpload={canUpload}
      canDownload
      uploading={upload.isPending}
      downloading={downloading}
      onUpload={(file, docType) => {
        if (upload.isPending) return;
        upload.mutate(
          { id: instructorId, data: { file, doc_type: docType } },
          {
            onSuccess: () => {
              void queryClient.invalidateQueries({
                queryKey: getGetInstructorQueryKey(instructorId),
              });
              toast.success(`Đã tải lên giấy tờ "${INSTRUCTOR_DOC_SLOTS.find((s) => s.type === docType)?.label ?? docType}"`);
            },
            onError: (err) => toast.error(getErrorMessage(err)),
          },
        );
      }}
      onDownload={(docType) => {
        setDownloading(docType);
        // Presigned URL 900s — xin mới mỗi lần, không lưu lại.
        downloadInstructorDocument(instructorId, docType)
          .then((res) => {
            const url = res.data?.url;
            if (url) window.open(url, '_blank', 'noopener');
            else toast.error('Không nhận được URL tải xuống.');
          })
          .catch((err) => toast.error(getErrorMessage(err)))
          .finally(() => setDownloading(null));
      }}
    />
  );
}

export function InstructorHistory({ history }: { history: Instructor['history'] }) {
  const rows = history ?? [];
  if (!rows.length)
    return (
      <EmptyState title="Chưa có lịch sử vào/ra — hệ thống tự động ghi nhận khi đổi trạng thái hoặc xe." />
    );
  return (
    <div className="ops-table-scroll">
      <table>
        <thead>
          <tr>
            <th>Từ</th>
            <th>Đến</th>
            <th>Thời điểm</th>
            <th>Ghi chú</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h, i) => (
            <tr key={i}>
              <td>{h.from || '—'}</td>
              <td>{h.to || '—'}</td>
              <td>{fmtDateTime(h.at)}</td>
              <td>{h.note || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Checklist tiêu chuẩn giáo viên theo Khoản 2 Điều 10 Nghị định 94/2025/NĐ-CP (HDSD §8.2);
 * lưu vào instructors.compliance.standard_checklist JSONB. */
const CHECKLIST_ITEMS: Array<[string, string]> = [
  ['trinh_do_chuyen_mon', 'Bằng tốt nghiệp trung cấp chuyên nghiệp trở lên (Khoản 2 Điều 10 NĐ 94)'],
  ['gplx', 'Giấy phép lái xe hạng tương ứng hoặc cao hơn hạng xe đào tạo (đủ thâm niên)'],
  ['chung_chi_gv', 'Giấy chứng nhận giáo viên dạy thực hành lái xe còn hiệu lực'],
  ['suc_khoe', 'Giấy khám sức khỏe đủ điều kiện hành nghề'],
  ['hop_dong', 'Hợp đồng lao động / hồ sơ nhân sự tại trung tâm'],
];

export function ChecklistTab({ instructor }: { instructor: Instructor }) {
  const update = useUpdateInstructor();
  const canManage = hasPermission(
    useAuthStore((s) => s.permissions),
    'instructor:manage',
  );
  const current = (instructor.compliance?.standard_checklist ?? {}) as Record<string, boolean>;
  const [value, setValue] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(CHECKLIST_ITEMS.map(([k]) => [k, !!current[k]])),
  );
  const dirty = CHECKLIST_ITEMS.some(([k]) => !!value[k] !== !!current[k]);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Checklist tiêu chuẩn giáo viên dạy lái xe theo Khoản 2 Điều 10 Nghị định 94.
      </p>
      {CHECKLIST_ITEMS.map(([key, label]) => (
        <label key={key} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={!!value[key]}
            disabled={!canManage || update.isPending}
            onChange={(e) => setValue((v) => ({ ...v, [key]: e.target.checked }))}
          />
          {label}
        </label>
      ))}
      {canManage && (
        <Button
          disabled={!dirty || update.isPending}
          onClick={() =>
            update.mutate(
              { id: instructor.id ?? '', data: { standard_checklist: value } },
              {
                onSuccess: () => {
                  void queryClient.invalidateQueries({ queryKey: ['/api/v1/instructors'] });
                  if (instructor.id) {
                    void queryClient.invalidateQueries({
                      queryKey: getGetInstructorQueryKey(instructor.id),
                    });
                  }
                  toast.success('Đã lưu checklist tiêu chuẩn giáo viên');
                },
                onError: (err) => toast.error(getErrorMessage(err)),
              },
            )
          }
        >
          {update.isPending ? 'Đang lưu...' : 'Lưu checklist'}
        </Button>
      )}
    </div>
  );
}