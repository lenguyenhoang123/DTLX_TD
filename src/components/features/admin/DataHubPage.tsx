import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { StatusBadge } from './common';
import ImportDataButton, { ImportDataDialog } from './ImportDataDialog';
import { downloadDataBackup, type ImportKind } from '@/api/v4-extensions';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/error';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';

const sources = [
  {
    kind: 'vehicles',
    title: 'Danh sách xe tập lái',
    description:
      'Nhận biển số, hiệu xe, hạng xe (tự chuẩn hóa B2 → B), nguồn gốc, ngày cấp, ngày hết hạn và chủ xe. Dữ liệu được kiểm tra và chuẩn hoá trước khi nhập.',
  },
  {
    kind: 'instructors',
    title: 'Danh sách giáo viên',
    description:
      'Nhận họ tên, hạng, loại giáo viên, cơ hữu/thỉnh giảng và xe phân công. Kiểm tra thông tin trước khi nhập.',
  },
] as const;

export default function DataHubPage() {
  const [params, setParams] = useSearchParams();
  const legacy = params.get('kind');
  // Keep old contextual links working without exposing unrelated import cards.
  const legacyKind = (['vehicles', 'instructors', 'theory', 'cabin', 'dat', 'c08'] as const).find((kind) => kind === legacy);
  const [latest, setLatest] = useState<Partial<Record<ImportKind, { at: string; rows: number }>>>({});
  const [backingUp, setBackingUp] = useState(false);
  // RC §2 — sao lưu toàn hệ thống cần quyền riêng data:backup
  // (extra-only); ẩn card thay vì để API trả 403.
  const permissions = useAuthStore((s) => s.permissions);
  const canBackup = hasPermission(permissions, 'data:backup');
  const closeLegacy = () => {
    const next = new URLSearchParams(params);
    next.delete('kind');
    setParams(next, { replace: true });
  };
  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Nhập và kết nối dữ liệu</h1>
          <p>DTLX 360 chỉ đọc dữ liệu từ hệ thống gốc, không nhập lại và không sửa ngược.</p>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sources.map((source) => (
          <article key={source.kind} className="rounded-lg border bg-card p-5 space-y-3">
            <h2 className="font-semibold">{source.title}</h2>
            <p className="text-xs text-muted-foreground">Phần mềm của Sở hoặc BA GPS → Xuất Excel</p>
            <p className="text-sm">{source.description}</p>
            <div className="flex flex-wrap items-center gap-3">
              <ImportDataButton kind={source.kind} label="Chọn tệp Excel"
                onImported={(report) => setLatest((old) => ({ ...old, [source.kind]: { at: new Date().toLocaleString('vi-VN'), rows: report.applied ?? 0 } }))} />
              <span className="text-xs text-muted-foreground">{latest[source.kind]
                ? `Lần nhập trong phiên: ${latest[source.kind]?.at} · ${latest[source.kind]?.rows} dòng`
                : 'Chưa nhập trong phiên này'}</span>
            </div>
          </article>
        ))}
        {canBackup && (
        <article className="rounded-lg border bg-card p-5 space-y-3">
          <h2 className="font-semibold">Sao lưu dữ liệu</h2>
          <p className="text-sm">
            Tải toàn bộ dữ liệu hệ thống dưới dạng JSON để sao lưu ngoại
            tuyến. Chức năng khôi phục sẽ được bổ sung sau khi xác nhận
            quy tắc ghi đè/hợp nhất.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              loading={backingUp}
              onClick={async () => {
                setBackingUp(true);
                try {
                  await downloadDataBackup();
                  toast.success('Đã tải tệp sao lưu.');
                } catch (err) {
                  toast.error(getErrorMessage(err));
                } finally {
                  setBackingUp(false);
                }
              }}
            >
              Tải sao lưu JSON
            </Button>
            <span className="text-xs text-muted-foreground">
              Khôi phục: chờ xác nhận quy tắc hợp nhất
            </span>
          </div>
        </article>
        )}
        <article className="rounded-lg border bg-card p-5">
          <h2 className="mb-3 font-semibold">Kết nối tự động (đang chờ nhà cung cấp)</h2>
          <div className="divide-y">
            {[
              ['BA GPS (DAT)', 'Chờ xác nhận kết nối'],
              ['Phần mềm Cục Đường bộ', 'Nhập tệp'],
              ['Phần mềm của Sở', 'Nhập tệp Excel'],
              ['Cabin học lái', 'Chưa xác định'],
            ].map(([name, status]) => <div key={name} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span>{name}</span><StatusBadge label={status} tone={status === 'Chờ xác nhận kết nối' ? 'warn' : 'muted'} />
            </div>)}
          </div>
        </article>
      </div>
      {legacyKind && <ImportDataDialog key={legacyKind} kind={legacyKind} onClose={closeLegacy}
        onImported={(report) => setLatest((old) => ({ ...old, [legacyKind]: { at: new Date().toLocaleString('vi-VN'), rows: report.applied ?? 0 } }))} />}
    </section>
  );
}
