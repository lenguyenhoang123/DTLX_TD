import { useRef, useState } from 'react';
import { CheckCircle2, Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/shared/FormDialog';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { useAuthStore } from '@/stores/auth';
import { hasPermission } from '@/auth/permissions';
import { StatusBadge } from './common';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { downloadImportTemplate, runImportFile, type GenericImportReport, type ImportKind } from '@/api/v4-extensions';

interface ImportSpec {
  kind: ImportKind;
  title: string;
  system: string;
  description: string;
  columnsHint: string;
  invalidateKeys: string[];
}

const IMPORT_SPECS: ImportSpec[] = [
  {
    kind: 'vehicles',
    title: 'Danh sách xe tập lái',
    system: 'Phần mềm của Sở hoặc BA GPS → Xuất Excel',
    description:
      'Nhập mới hoặc cập nhật biển số, hạng xe, nguồn sở hữu (Trung tâm / Nhà đầu tư / Xe thuê), hạn giấy phép, đăng kiểm, bảo hiểm và IMEI DAT.',
    columnsHint:
      'Biển số (plate_number)*, hạng xe (license_class)*, loại sở hữu (ownership_type)*, mã nhà đầu tư (investor_code), nhãn hiệu (brand), số giấy phép (permit_no), hạn giấy phép (permit_expires_at), hạn đăng kiểm (inspection_expires_at), hạn bảo hiểm (insurance_expires_at), IMEI DAT (dat_imei), trạng thái DAT (dat_status)',
    invalidateKeys: ['/api/v1/vehicles'],
  },
  {
    kind: 'instructors',
    title: 'Danh sách giáo viên',
    system: 'Phần mềm của Sở hoặc BA GPS → Xuất Excel',
    description:
      'Nhập mới hoặc cập nhật mã giáo viên, họ tên, phân loại giảng dạy (Lý thuyết / Thực hành / Cả hai), hạng đào tạo, biển số xe phân công, hạn chứng chỉ và điện thoại.',
    columnsHint:
      'Mã giáo viên (code)*, họ tên (full_name)*, loại giáo viên (instructor_type)*, hạng đào tạo (license_class), biển số xe (plate_number), hạn chứng chỉ (cert_expires_at), điện thoại (phone), có Zalo (has_zalo), loại hợp đồng (employment_type), ngày nhận việc (hired_at), trạng thái (status)',
    invalidateKeys: ['/api/v1/instructors'],
  },
  {
    kind: 'theory',
    title: 'Nhập tệp tổng hợp học trực tuyến',
    system: 'Phần mềm LMS Lý thuyết',
    description:
      'Đồng bộ tổng giờ học lý thuyết và kết quả theo từng môn/nội dung. Tự động chống cộng trùng khi import lại cùng file.',
    columnsHint:
      'Mã học viên (student_code)*, mã khóa (course_code)*, nội dung (content)*, tổng giờ (total_hours)*, kết quả (result), ngày ghi nhận (recorded_at), ngày phiên (session_date)',
    invalidateKeys: ['/api/v1/courses', '/api/v1/enrollments'],
  },
  {
    kind: 'cabin',
    title: 'Nhập kết quả Cabin',
    system: 'Hệ thống máy Cabin mô phỏng',
    description:
      'Đồng bộ số giờ học mô phỏng theo máy Cabin, phiên học và kết quả hoàn thành vào hồ sơ đào tạo học viên.',
    columnsHint: 'Mã học viên (student_code)*, mã khóa (course_code)*, số giờ (hours)*, ngày học (session_date), số máy (machine_no), nội dung (content), kết quả (result)',
    invalidateKeys: ['/api/v1/courses', '/api/v1/enrollments'],
  },
  {
    kind: 'dat',
    title: 'Nhập kết quả DAT (BA GPS)',
    system: 'Phần mềm giám sát hành trình DAT',
    description:
      'Đồng bộ số giờ, quãng đường, giờ ban đêm và giờ số tự động; tự động kiểm tra chéo mã giáo viên và biển số xe.',
    columnsHint:
      'Mã học viên (student_code)*, mã khóa (course_code)*, mã giáo viên (instructor_code)*, biển số xe (plate_number)*, ngày học (session_date)*, giờ bắt đầu (start_time), số giờ (hours)*, quãng đường (km), giờ ban đêm (night_hours), giờ số tự động (auto_hours)',
    invalidateKeys: ['/api/v1/courses', '/api/v1/enrollments'],
  },
  {
    kind: 'c08',
    title: 'Nhập danh sách vi phạm (C08)',
    system: 'Cổng dữ liệu Cục CSGT (C08)',
    description:
      'Ghi nhận quyết định vi phạm gắn với hồ sơ học viên để cảnh báo trước khi lập Báo cáo 2 và đăng ký sát hạch (bỏ qua hồ sơ đã có ngày trả lại).',
    columnsHint:
      'Mã học viên (student_code)*, mã vi phạm (violation_code), nội dung vi phạm (description), số quyết định (decision_no), ngày vi phạm (violated_at), ngày trả lại (returned_at)',
    invalidateKeys: ['/api/v1/students', '/api/v1/alerts/students'],
  },
];


export function ImportDataDialog({ kind, onClose, onImported }: {
  kind: ImportKind;
  onClose: () => void;
  onImported?: (report: GenericImportReport) => void;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const spec = IMPORT_SPECS.find((item) => item.kind === kind)!;
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<GenericImportReport | null>(null);
  const [busy, setBusy] = useState<'template' | 'preview' | 'confirm' | ''>('');
  const [confirmed, setConfirmed] = useState(false);
  const lock = useRef(false);
  const canConfirm = !!file && !!report?.preview && (report.valid_count ?? 0) > 0 && !confirmed;
  if (!hasPermission(permissions, 'data:import')) return null;

  async function run(mode: 'template' | 'preview' | 'confirm') {
    if (lock.current || (mode !== 'template' && !file) || (mode === 'confirm' && !canConfirm)) return;
    lock.current = true;
    setBusy(mode);
    if (mode === 'preview') { setReport(null); setConfirmed(false); }
    try {
      if (mode === 'template') {
        await downloadImportTemplate(kind);
        return;
      }
      if (!file) return;
      const result = await runImportFile(kind, file, mode === 'preview');
      if (!result) throw new Error('Máy chủ không trả kết quả nhập dữ liệu.');
      setReport(result);
      if (mode === 'confirm') {
        setConfirmed(true);
        onImported?.(result);
        for (const key of [...spec.invalidateKeys, '/api/v1/alerts/students', '/api/v1/alerts/resources']) {
          void queryClient.invalidateQueries({ queryKey: [key] });
        }
        toast.success(`Đã nhập ${result.applied ?? 0} dòng.`);
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()} title={spec.title}
      description={spec.description} pending={!!busy}
      footer={<>
        <Button variant="outline" onClick={onClose} disabled={!!busy}>Đóng</Button>
        <Button variant="outline" onClick={() => void run('preview')} disabled={!file || !!busy}
          loading={busy === 'preview'}>Kiểm tra tệp</Button>
        {canConfirm && <Button onClick={() => void run('confirm')} disabled={!!busy}
          loading={busy === 'confirm'}><CheckCircle2 size={15} /> Xác nhận nhập ({report?.valid_count} dòng)</Button>}
      </>}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-foreground">Tệp Excel (.xlsx)</span>
          <Button variant="outline" size="sm" onClick={() => void run('template')} disabled={!!busy}>
            <Download size={14} /> Tải tệp mẫu
          </Button>
        </div>
        <FileDropzone
          file={file}
          onFileChange={(picked) => {
            if (lock.current) return;
            setFile(picked);
            setReport(null);
            setConfirmed(false);
          }}
          accept=".xlsx"
          disabled={!!busy}
          ariaLabel="Chọn tệp Excel (.xlsx)"
          hint={`Nguồn: ${spec.system}`}
          formats={['XLSX']}
        />
        <p className="text-xs text-muted-foreground">Khi tự lập tệp, dùng đúng tên trong ngoặc làm tiêu đề cột. Dấu * chỉ cột bắt buộc. Tệp mẫu dùng cấu trúc nội bộ. {spec.columnsHint}</p>
        {report && <div className="space-y-3 rounded-md border p-3" role="status">
          <StatusBadge label={confirmed ? 'Đã nhập dữ liệu' : 'Kết quả kiểm tra — chưa ghi dữ liệu'} tone={confirmed ? 'good' : 'warn'} />
          <div className="flex flex-wrap gap-2">
            <StatusBadge label={`Tổng: ${report.total_rows ?? 0}`} tone="muted" />
            <StatusBadge label={`Hợp lệ: ${report.valid_count ?? 0}`} tone="good" />
            <StatusBadge label={`Lỗi: ${report.invalid_count ?? 0}`} tone={(report.invalid_count ?? 0) ? 'bad' : 'muted'} />
            {report.inserted !== undefined && <StatusBadge label={`Thêm mới: ${report.inserted}`} tone="good" />}
            {report.updated !== undefined && <StatusBadge label={`Cập nhật: ${report.updated}`} tone="muted" />}
            {report.unchanged !== undefined && <StatusBadge label={`Không đổi: ${report.unchanged}`} tone="muted" />}
            {!!report.skipped_duplicates && <StatusBadge label={`Trùng: ${report.skipped_duplicates}`} tone="muted" />}
            {!!report.skipped_returned && <StatusBadge label={`Đã trả lại: ${report.skipped_returned}`} tone="muted" />}
            {confirmed && <StatusBadge label={`Đã ghi: ${report.applied ?? 0}`} tone="good" />}
          </div>
          {!!report.errors?.length && <div className="max-h-52 overflow-auto text-sm text-destructive">
            {report.errors.map((e, i) => <p key={i}>Dòng {e.row ?? '—'}{e.column ? ` · ${e.column}` : ''}: {e.message}</p>)}
          </div>}
        </div>}
      </div>
    </FormDialog>
  );
}

export default function ImportDataButton({ kind, label, onImported }: {
  kind: ImportKind;
  label: string;
  onImported?: (report: GenericImportReport) => void;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const [open, setOpen] = useState(false);
  if (!hasPermission(permissions, 'data:import')) return null;
  return <>
    <Button variant="outline" onClick={() => setOpen(true)}><Upload size={15} /> {label}</Button>
    {open && <ImportDataDialog kind={kind} onClose={() => setOpen(false)} onImported={onImported} />}
  </>;
}
