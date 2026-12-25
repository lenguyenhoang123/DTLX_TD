import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { downloadDocument } from '@/api/endpoints/documents/documents';
import type { Document } from '@/api/models';
import { CATEGORY_LABELS } from '@/components/features/admin/format';
import { MetricCard } from '@/components/features/admin/MetricCard';

export function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <MetricCard label={label} value={value} hint={sub} />;
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function SimpleTable({
  cols,
  rows,
  rowKey,
}: {
  cols: { h: string; c: (r: never) => React.ReactNode }[];
  rows: unknown[];
  rowKey: (r: never) => string;
}) {
  if (!rows.length) return <EmptyState title="Chưa có dữ liệu" />;
  return (
    <div className="ops-data-table">
      <div className="ops-table-scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c, i) => (
                <th key={i}>{c.h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r as never)}>
                {cols.map((c, i) => (
                  <td key={i}>{c.c(r as never)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DocRows({ docs }: { docs: Document[] }) {
  return (
    <div>
      {docs.map((d) => (
        <div key={d.id} className="flex items-center justify-between gap-3 border-t py-2.5 text-sm first:border-t-0 first:pt-0 last:pb-0">
          <div>
            <div className="font-semibold">{d.title}</div>
            <div className="text-xs text-muted-foreground">
              {[CATEGORY_LABELS[d.category ?? ''] ?? d.category, d.course_code ?? 'Dùng chung'].filter(Boolean).join(' · ')}
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="ops-row-action"
            title={`Tải ${d.title}`}
            aria-label={`Tải ${d.title}`}
            onClick={async () => {
              try {
                if (!d.id) throw new Error('Không xác định được tài liệu');
                const res = await downloadDocument(d.id);
                if (!res.data?.url) throw new Error('Không lấy được liên kết tải');
                window.open(res.data.url, '_blank', 'noopener');
              } catch (err) {
                toast.error(getErrorMessage(err));
              }
            }}
          >
            <Download size={15} />
          </Button>
        </div>
      ))}
    </div>
  );
}
