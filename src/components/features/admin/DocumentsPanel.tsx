import { useRef, useState } from 'react';
import { Camera, Download, Eye, FileText, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/shared/Field';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { EmptyState } from '@/components/shared/Feedback';
import type { DocEntry } from '@/api/models';
import { fmtDateTime } from './format';
import {
  ALLOWED_DOC_EXT,
  DOC_TYPE_RE,
  MAX_DOC_SIZE_MB,
  validateAndPrepareDocumentFile,
} from './upload';

function fmtSize(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function hasFile(doc?: DocEntry): boolean {
  return Boolean(doc?.file_key || doc?.files?.length);
}

export interface DocumentSlotDef {
  /** Mã giấy tờ gửi lên máy chủ (doc_type). */
  type: string;
  /** Tên tiếng Việt hiển thị. */
  label: string;
}

/** Các ô giấy tờ cố định của xe tập lái (mã đang dùng ở FE). */
export const VEHICLE_DOC_SLOTS: readonly DocumentSlotDef[] = [
  { type: 'dang_ky_xe', label: 'Giấy đăng ký xe' },
  { type: 'dang_kiem', label: 'Phiếu đăng kiểm' },
  { type: 'bao_hiem', label: 'Bảo hiểm' },
  { type: 'hop_dong_thue', label: 'Hợp đồng thuê xe' },
  { type: 'giay_phep_tap_lai', label: 'Giấy phép xe tập lái' },
];

/** Các ô giấy tờ cố định của giáo viên; mã lấy lại từ nơi đang dùng (cccd, gplx, trinh_do_chuyen_mon, chung_chi_gv). */
export const INSTRUCTOR_DOC_SLOTS: readonly DocumentSlotDef[] = [
  { type: 'cccd', label: 'Căn cước' },
  { type: 'gplx', label: 'Giấy phép lái xe' },
  { type: 'trinh_do_chuyen_mon', label: 'Bằng cấp chuyên môn' },
  { type: 'chung_chi_su_pham', label: 'Chứng chỉ sư phạm' },
  { type: 'chung_chi_gv', label: 'Giấy chứng nhận giáo viên' },
];

export interface DocumentsPanelProps {
  documents: Record<string, DocEntry> | undefined;
  canUpload: boolean;
  canDownload: boolean;
  uploading: boolean;
  downloading: string | null;
  onUpload: (file: File, docType: string) => void;
  /** Ẩn ô nhập doc_type khi caller đã cố định loại giấy tờ (chế độ cũ). */
  fixedDocType?: string;
  /** Gợi ý tải ảnh từ camera trên điện thoại (HDSD §3 "Chụp/tải ảnh"). */
  cameraCapture?: boolean;
  /** Danh sách ô cố định theo đối tượng (xe, giáo viên); bỏ trống = chế độ nhập mã cũ. */
  slots?: readonly DocumentSlotDef[];
  onDownload: (docType: string) => void;
}

/**
 * Hồ sơ giấy tờ (documents JSONB map doc_type → DocEntry).
 * Có `slots` thì hiện danh sách ô cố định, mỗi ô hai nút "Tải ảnh/tệp" và
 * "Chụp trực tiếp"; giấy tờ mã lạ vẫn hiện ở nhóm "Giấy tờ khác".
 * Download qua Presigned URL 900s — URL không được lưu lại, xin URL mới mỗi lần.
 */
export function DocumentsPanel({
  documents,
  canUpload,
  canDownload,
  uploading,
  downloading,
  onUpload,
  fixedDocType,
  cameraCapture,
  slots,
  onDownload,
}: DocumentsPanelProps) {
  const [docType, setDocType] = useState(fixedDocType ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [preparing, setPreparing] = useState(false);
  const busy = uploading || preparing;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const targetTypeRef = useRef('');
  const entries = Object.entries(documents ?? {}).sort(([a], [b]) => a.localeCompare(b));

  const submit = async () => {
    if (!file) {
      setErr('Vui lòng chọn file.');
      return;
    }
    const t = (fixedDocType ?? docType).trim();
    if (!DOC_TYPE_RE.test(t)) {
      setErr('Mã loại giấy tờ chỉ gồm chữ không dấu, số, gạch dưới hoặc gạch ngang (tối đa 50 ký tự).');
      return;
    }
    const result = await validateAndPrepareDocumentFile(file);
    if (!result.ok) {
      setErr(result.error);
      return;
    }
    setErr('');
    onUpload(result.file, t);
    setDocType('');
    setFile(null);
  };

  const openPicker = (input: HTMLInputElement | null, type: string) => {
    if (busy) return;
    targetTypeRef.current = type;
    input?.click();
  };

  const onPicked = async (picked: File | null) => {
    const type = targetTypeRef.current;
    if (!picked || !type) return;
    setPreparing(true);
    const result = await validateAndPrepareDocumentFile(picked).finally(() => setPreparing(false));
    if (!result.ok) {
      setErr(`${picked.name}: ${result.error}`);
      return;
    }
    setErr('');
    onUpload(result.file, type);
  };

  const renderSlotRow = (type: string, label: string, doc: DocEntry | undefined, isExtra = false) => (
    <li key={type} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">
          {hasFile(doc) ? 'Đã có ảnh' : 'Chưa có ảnh'}
          {doc?.uploaded_at ? ` — ${fmtDateTime(doc.uploaded_at)}` : ''}
          {isExtra ? ` · ${fmtSize(doc?.file_size)}` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {canUpload && (
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => openPicker(fileInputRef.current, type)}
            >
              <Upload className="h-4 w-4" />
              Tải ảnh/tệp
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => openPicker(cameraInputRef.current, type)}
            >
              <Camera className="h-4 w-4" />
              Chụp trực tiếp
            </Button>
          </>
        )}
        {hasFile(doc) && canDownload && (
          <Button
            variant="outline"
            size="sm"
            disabled={downloading === type}
            onClick={() => onDownload(type)}
            title="Mở giấy tờ"
          >
            <Eye className="h-4 w-4" />
            {downloading === type ? 'Đang mở...' : 'Xem'}
          </Button>
        )}
      </div>
    </li>
  );

  const slotTypes = new Set((slots ?? []).map((s) => s.type));
  const extraEntries = entries.filter(([type]) => !slotTypes.has(type) && type !== 'photo');

  return (
    <div className="space-y-4">
      {!slots && canUpload && (
        <form
          className="space-y-3 rounded-lg border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <p className="text-sm font-semibold">Tải giấy tờ lên kho lưu trữ</p>
          <FileDropzone
            file={file}
            onFileChange={setFile}
            accept={cameraCapture ? 'image/*' : ALLOWED_DOC_EXT.map((x) => `.${x}`).join(',')}
            capture={cameraCapture ? 'environment' : undefined}
            disabled={uploading}
            ariaLabel={cameraCapture ? 'Ảnh giấy tờ' : 'Chọn tệp giấy tờ'}
            title={cameraCapture ? 'Kéo thả hoặc chụp ảnh giấy tờ' : 'Kéo thả giấy tờ vào đây'}
            hint={
              cameraCapture
                ? `hoặc nhấp để chụp / chọn ảnh từ thiết bị · tối đa ${MAX_DOC_SIZE_MB} MB`
                : `hoặc nhấp để chọn từ máy tính · tối đa ${MAX_DOC_SIZE_MB} MB`
            }
            formats={cameraCapture ? ['JPG', 'PNG', 'WEBP'] : ['PDF', 'JPG/PNG', 'DOCX', 'XLSX', 'CSV']}
            maxSizeLabel={`Tối đa ${MAX_DOC_SIZE_MB} MB`}
          />
          <div className="flex flex-wrap items-end justify-between gap-3">
            {!fixedDocType && (
              <div className="w-full sm:w-56">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Loại giấy tờ
                </label>
                <Input
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  placeholder="dang_kiem"
                  list="doc-type-suggestions"
                  disabled={uploading}
                />
                <datalist id="doc-type-suggestions">
                  <option value="giay_phep_tap_lai" />
                  <option value="dang_kiem" />
                  <option value="bao_hiem" />
                  <option value="hop_dong_thue" />
                  <option value="dang_ky_xe" />
                  <option value="chung_chi" />
                </datalist>
              </div>
            )}
            <Button type="submit" disabled={uploading || !file} className="ml-auto">
              <Upload className="h-4 w-4" />
              {uploading ? 'Đang tải lên...' : 'Tải lên'}
            </Button>
          </div>
          {err && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {err}
            </p>
          )}
        </form>
      )}

      {slots ? (
        <>
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            accept={ALLOWED_DOC_EXT.map((x) => `.${x}`).join(',')}
            onChange={(e) => {
              void onPicked(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            className="sr-only"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              void onPicked(e.target.files?.[0] ?? null);
              e.target.value = '';
            }}
          />
          <ul className="divide-y rounded-md border">
            {slots.map((s) => renderSlotRow(s.type, s.label, documents?.[s.type]))}
            {extraEntries.length > 0 && (
              <li className="bg-muted/40 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Giấy tờ khác
              </li>
            )}
            {extraEntries.map(([type, doc]) =>
              renderSlotRow(type, doc.title || type, doc, true),
            )}
          </ul>
          {err && (
            <p role="alert" className="text-sm text-destructive">
              {err}
            </p>
          )}
        </>
      ) : entries.length === 0 ? (
        <EmptyState title="Chưa có giấy tờ nào" />
      ) : (
        <ul className="divide-y rounded-md border">
          {entries.map(([type, doc]) => (
            <li key={type} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{type}</code>
                  {doc.title ? <span className="ml-2">{doc.title}</span> : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmtSize(doc.file_size)}
                  {doc.uploaded_at ? ` — ${fmtDateTime(doc.uploaded_at)}` : ''}
                </p>
              </div>
              {canDownload && (
                <Button
                  variant="outline"
                  disabled={downloading === type}
                  onClick={() => onDownload(type)}
                  title="Xin Presigned URL và mở file"
                >
                  <Download className="h-4 w-4" />
                  {downloading === type ? 'Đang xin URL...' : 'Tải xuống'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!slots && (
        <p className="text-xs text-muted-foreground">
          Link tải xuống là Presigned URL hiệu lực 900s — hệ thống xin URL mới mỗi lần, không lưu URL
          cố định.
        </p>
      )}
    </div>
  );
}
