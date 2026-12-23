import { useState } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { FormDialog } from '@/components/shared/FormDialog';
import { getErrorMessage } from '@/utils/error';
import { useUploadDocument } from '@/api/endpoints/documents/documents';
import type { DocumentUploadRequestCategory } from '@/api/models';
import { DocumentUploadRequestCategory as UploadCat } from '@/api/models';
import { CATEGORY_LABELS } from '@/components/features/admin/format';
import { ALLOWED_DOC_EXT, MAX_DOC_SIZE, prepareDocumentFile, validateUploadFile } from '@/components/features/admin/upload';
import { UPLOAD_CATEGORIES } from '@/components/features/admin/documents/document-helpers';
import { type MetaFields, EMPTY_META, metaPatch } from '@/components/features/admin/documents/document-metadata';
import { MetaFieldset } from '@/components/features/admin/documents/MetaFieldset';

export function UploadDialog({
  open,
  onOpenChange,
  courseOptions,
  onDone,
  defaultCategory = UploadCat.OTHER,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  courseOptions: { id: string; label: string }[];
  onDone: () => void;
  defaultCategory?: DocumentUploadRequestCategory;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentUploadRequestCategory>(defaultCategory);
  const [courseId, setCourseId] = useState('');
  const [meta, setMeta] = useState<MetaFields>(EMPTY_META);
  const upload = useUploadDocument();
  const submit = async () => {
    if (!file || !title.trim()) {
      toast.error('Chọn file và nhập tên tài liệu');
      return;
    }
    const fileErr = validateUploadFile(file.name, file.size);
    if (fileErr) {
      toast.error(fileErr);
      return;
    }
    // Kiểm tra và chuẩn bị tệp trước khi lưu (tối đa 100 MB).
    const prepared = await prepareDocumentFile(file);
    if (!prepared || prepared.size > MAX_DOC_SIZE) {
      toast.error('Không đọc được tệp hoặc dung lượng vượt quá 100 MB.');
      return;
    }
    try {
      const m = metaPatch(meta);
      await upload.mutateAsync({
        data: {
          file: prepared,
          category,
          title: title.trim(),
          ...(courseId && category !== UploadCat.REGULATION
            ? { course_id: courseId }
            : {}),
          ...(Object.keys(m).length ? { meta: JSON.stringify(m) } : {}),
        },
      });
      toast.success('Đã tải lên tài liệu');
      onDone();
      onOpenChange(false);
      setFile(null);
      setTitle('');
      setMeta(EMPTY_META);
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      pending={upload.isPending}
      title="Tải lên tài liệu"
      description="Tệp được lưu trữ bảo mật và kiểm tra định dạng phía máy chủ (tối đa 100 MB)."
    >
      <div className="space-y-3 p-1">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <span className="ui-field-label text-sm font-medium">
              Tệp tài liệu <span className="ui-required">*</span>
            </span>
            <FileDropzone
              file={file}
              onFileChange={(picked) => {
                setFile(picked);
                if (picked && !title.trim()) {
                  setTitle(picked.name.replace(/\.[^.]+$/, ''));
                }
              }}
              accept={ALLOWED_DOC_EXT.map((x) => `.${x}`).join(',')}
              disabled={upload.isPending}
              ariaLabel="File tài liệu"
              title="Kéo thả tài liệu vào đây"
              hint="hoặc nhấp để chọn từ máy tính · tự động tối ưu dung lượng ảnh"
              formats={['PDF', 'JPG/PNG', 'DOCX', 'XLSX', 'CSV']}
              maxSizeLabel="Tối đa 100 MB"
            />
          </div>
          <Field label="Tên tài liệu" required>
            <Input
              value={title}
              placeholder="Tự động gợi ý từ tên tệp hoặc nhập thủ công"
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Loại tài liệu" required>
            <Select
              aria-label="Loại tài liệu"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentUploadRequestCategory)}
            >
              {UPLOAD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          {category !== UploadCat.REGULATION && (
            <Field label="Khóa học" hint="Bỏ trống = dùng chung" className="sm:col-span-2">
              <Select
                aria-label="Khóa học"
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
        </div>
        <MetaFieldset
          meta={meta}
          onChange={setMeta}
          isRegulation={category === UploadCat.REGULATION}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={upload.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} loading={upload.isPending}>
            <Upload size={15} /> {upload.isPending ? 'Đang tải…' : 'Tải lên'}
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}