import { useState, type ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Eye, LockKeyhole, Plus, Info, ChevronDown, LayoutGrid, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hasPermission, isReadOnlyRole, resolvePermissions } from '@/auth/permissions';
import { primaryPreviewForm } from './preview-action-policy';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/shared/Field';
import { Badge, DatePicker, Dropdown } from '@/components/ui/premium-controls';
import { MetricCard } from '@/components/features/admin/MetricCard';
import { PipelineOverview } from '@/components/features/admin/PipelineOverview';
import { HTML_STAGE_LABELS } from '@/components/features/admin/PortalPresentation';
import { adminNavigationIcons } from '@/components/layout/admin-navigation';
import { Link } from 'react-router-dom';
import { DataTable } from '@/components/shared/DataTable';
import {
  fixtureRows,
  metrics,
  stageCounts,
  students,
  teachers,
  teacherStudents,
  studentSelf,
  groupStudents,
  financeSeries,
  money,
  revenue,
  cost,
  debt,
  formChoices,
  studentLabel,
} from './preview-fixtures';
import { FormDialog } from '@/components/shared/FormDialog';
import {
  PhonePortal,
  PortalBanner,
  PortalCard,
  StageTimeline,
  PortalMetric,
} from '@/components/features/admin/PortalPresentation';
import type { Field } from '@/components/features/training/modules';
import { HTML_GAPS, type HtmlPage, HTML_PAGES } from '@/configs/html-fidelity';
import {
  roleDefinition,
  previewGroups,
  rolePreviewPath,
  type PreviewPage,
  type PreviewRole,
  type OrgModelKind,
} from './role-preview-model';
import {
  HTML_SCREEN_SCHEMA,
  recordResolutionForm,
  submissionForm,
  type PreviewForm,
  type PreviewSection,
} from './html-preview-schema';

const normalize = (v: string) =>
  v
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
function filterIndex(section: PreviewSection, label: string): number {
  const aliases: Record<string, string[]> = {
    'Giáo viên / nhà đầu tư': ['GV / nhà đầu tư', 'Giáo viên', 'Nhà đầu tư'],
    Loại: ['Loại', 'Mức'],
    'Cảnh báo': ['Cảnh báo', 'Nội dung'],
    'Trạng thái': ['Trạng thái', 'Tình trạng'],
    'Hạn giấy phép': ['Hết hạn GP', 'Hết hạn giấy phép'],
    'Lệ phí': ['Lệ phí', 'Phí'],
    Năm: ['Ngày', 'Thời gian'],
    Tháng: ['Ngày', 'Thời gian'],
    Kỳ: ['Kỳ'],
  };
  return (
    (aliases[label] ?? [label]).map((key) => section.columns.indexOf(key)).find((i) => i >= 0) ?? -1
  );
}
function PreviewTable({
  section,
  role,
  model,
  search = '',
  filters = {},
  externalSearch,
  hideSearch = false,
  hideTitle = false,
  filterFields,
  toolbarActions,
  onResetFilters,
}: {
  externalSearch?: { value: string; onChange: (v: string) => void };
  hideSearch?: boolean;
  hideTitle?: boolean;
  filterFields?: ReactNode;
  toolbarActions?: ReactNode;
  onResetFilters?: () => void;
  section: PreviewSection;
  role?: PreviewRole;
  model?: OrgModelKind;
  search?: string;
  filters?: Record<string, string>;
}) {
  const [detail, setDetail] = useState<Record<string, string> | null>(null);
  const rows = fixtureRows(section, role, model)
    .map<Record<string, string>>((row, index) => ({ ...row, __previewId: String(index) }))
    .filter((row) => {
      if (
        search &&
        !section.columns.some((_, i) => normalize(row[String(i)]).includes(normalize(search)))
      )
        return false;
      return Object.entries(filters).every(([label, value]) => {
        const index = filterIndex(section, label);
        return (
          !value ||
          index < 0 ||
          (label === 'Tháng'
            ? row[String(index)].match(/^\d{2}\/(\d{2})/)?.[1] === value
            : normalize(row[String(index)]).includes(normalize(value)))
        );
      });
    });
  return (
    <section
      className="ops-preview-table"
      data-demo-table="true"
      data-standalone={hideTitle || undefined}
      aria-label={section.title}
    >
      {!hideTitle && <h2>{section.title}</h2>}
      <DataTable<Record<string, string>>
        data={rows}
        preferenceKey={'preview:' + String(role) + ':' + section.title}
        externalSearch={externalSearch}
        hideSearch={hideSearch}
        showToolbarCount={false}
        getRowId={(row) => row.__previewId}
        selectionScope={JSON.stringify([role, section.title, search, filters])}
        clearSelectionButton={false}
        onRowDoubleClick={setDetail}
        contextActions={(row) => (
          <Button
            variant="outline"
            className="ui-preview-context-view"
            onClick={() => setDetail(row)}
          >
            <Eye size={16} aria-hidden="true" />
            Chi tiết
          </Button>
        )}
        filterFields={filterFields}
        toolbarActions={toolbarActions}
        onResetFilters={onResetFilters}
        columns={[
          ...section.columns.map<ColumnDef<Record<string, string>>>((label, index) => ({
            id: String(index),
            header: label,
            accessorFn: (row) => row[String(index)],
            cell: ({ getValue }) => {
              const v = String(getValue());
              const isStatus = /Trạng thái|Tình trạng|Cảnh báo|Kết quả|Báo cáo 1|^Mức$/.test(label);
              const tone = /Không đạt|Thiếu|Cần xử lý|Còn công nợ/.test(v)
                ? 'danger'
                : /Chờ|Chưa|Sắp|Nhắc nhở|Cần bổ sung/.test(v)
                  ? 'warning'
                  : /Đã|Đủ|Đạt|Hoạt động|Trong dự toán/.test(v)
                    ? 'success'
                    : 'neutral';
              return isStatus ? (
                <Badge tone={tone}>{v}</Badge>
              ) : (
                <span className={index === 0 ? 'font-medium' : ''}>{v}</span>
              );
            },
          })),
        ]}
      />
      <FormDialog
        open={!!detail}
        onOpenChange={(v) => {
          if (!v) setDetail(null);
        }}
        title={section.title}
        description="Bản ghi mẫu · chỉ xem"
        footer={
          <Button variant="outline" onClick={() => setDetail(null)}>
            Đóng
          </Button>
        }
      >
        {detail && (
          <dl className="ui-preview-record">
            {section.columns.map((label, i) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{detail[String(i)]}</dd>
              </div>
            ))}
          </dl>
        )}
      </FormDialog>
    </section>
  );
}
function PreviewFields({ fields, role }: { fields: readonly Field[]; role: PreviewRole }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <label className="space-y-1 text-sm" key={field.key}>
          <span className="block font-medium">
            {field.label}
            {field.required ? ' *' : ''}
          </span>
          {field.type === 'select' ||
          field.relation ||
          formChoices(field.label, role).length > 0 ? (
            <Select defaultValue="">
              <option value="">Chọn giá trị</option>
              {(field.options ?? formChoices(field.label, role)).map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
          ) : field.type === 'date' ? (
            <DatePicker aria-label={field.label} />
          ) : (
            <Input type={field.type ?? 'text'} placeholder={field.label} />
          )}
        </label>
      ))}
    </div>
  );
}
function PreviewFormDialog({
  value,
  onClose,
  role,
}: {
  value: PreviewForm | null;
  onClose: () => void;
  role: PreviewRole;
}) {
  return (
    <FormDialog
      open={value !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={value?.title ?? 'Biểu mẫu'}
      description="Dữ liệu minh họa. Bạn có thể thử nhập vào biểu mẫu."
      validationSummary="Thông tin nhập trong bản xem thử không được lưu vào hồ sơ nghiệp vụ."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Huỷ
          </Button>
          <Button disabled>{value?.submit ?? 'Lưu'}</Button>
        </>
      }
    >
      {value && (
        <div className="space-y-4">
          <PreviewFields fields={value.fields} role={role} />
        </div>
      )}
    </FormDialog>
  );
}
function KPIGrid({
  labels,
  highlight = false,
}: {
  labels: readonly string[];
  highlight?: boolean;
}) {
  return (
    <div className={`ops-metric-grid ops-metric-grid-${labels.length}`}>
      {labels.map((label, index) => (
        <MetricCard
          key={label}
          label={label}
          value={metrics[label] ?? '—'}
          className={highlight && index === 0 ? 'ops-metric-featured' : undefined}
        />
      ))}
    </div>
  );
}
function NoData({ children = 'Chưa có dữ liệu trong Preview' }: { children?: string }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
function YearFilter() {
  return <Badge tone="info">Năm mẫu 2026</Badge>;
}
function FinanceDashboard({ board }: { board: boolean }) {
  return (
    <div className="space-y-4">
      <div className="ops-finance-heading">
        <h2>Chỉ số tài chính</h2>
        <YearFilter />
      </div>
      <KPIGrid
        highlight
        labels={
          board
            ? [
                'Doanh thu năm',
                'Chi phí năm',
                'Chênh lệch thu – chi',
                'Tồn quỹ (gồm tiền thu hộ đang giữ)',
                'Thu hộ đã thu',
                'Thu hộ đang giữ, phải nộp',
                'Công nợ phải thu',
                'Khoản chi chờ duyệt',
              ]
            : ['Doanh thu năm', 'Chi phí năm', 'Chênh lệch', 'Công nợ phải thu', 'Thu hộ đang giữ']
        }
      />
      <div className="grid items-start gap-4 xl:grid-cols-3">
        <section className="rounded-lg border bg-card p-4 xl:col-span-2">
          <h2 className="font-semibold">
            Doanh thu và chi phí theo tháng {board ? '(không gồm thu hộ)' : ''}
          </h2>
          <div className="mt-3 flex flex-wrap gap-5 text-xs">
            <span className="flex items-center gap-2">
              <i className="h-3 w-3 rounded-sm bg-primary" />
              Doanh thu
            </span>
            <span className="flex items-center gap-2">
              <i className="h-3 w-3 rounded-sm bg-[#b68c45]" />
              Chi phí
            </span>
          </div>
          <div
            className="mt-5 grid h-52 grid-cols-12 items-end gap-1 border-b border-l border-border px-2"
            role="img"
            aria-label="Biểu đồ doanh thu và chi phí minh họa"
          >
            {financeSeries.map((m) => (
              <div
                key={m.month}
                className="flex h-full items-end justify-center gap-1"
                title={`Tháng ${m.month}: thu ${money(m.revenue)}, chi ${money(m.cost)}`}
              >
                <span
                  className="w-2.5 max-w-[45%] rounded-t bg-primary"
                  style={{
                    height:
                      (m.revenue / Math.max(...financeSeries.map((v) => v.revenue), 1)) * 95 + '%',
                  }}
                />
                <span
                  className="w-2.5 max-w-[45%] rounded-t bg-[#b68c45]"
                  style={{
                    height:
                      (m.cost / Math.max(...financeSeries.map((v) => v.revenue), 1)) * 95 + '%',
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-12 gap-1 text-center text-[10px] text-muted-foreground">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i}>T{i + 1}</span>
            ))}
          </div>
        </section>
        <PortalCard title="Ngân sách cần chú ý">
          <PortalMetric label="Thực hiện chi so với dự toán" value="80%" percent={80} />
          <PortalMetric label="Thực hiện thu so với dự toán" value="80%" percent={80} />
          <h3 className="font-semibold">Công nợ nhà đầu tư</h3>
          <p className="text-lg font-semibold text-primary">{money(debt)}</p>
          <p className="text-xs text-muted-foreground">Số tổng hợp minh họa</p>
        </PortalCard>
      </div>
      {board ? (
        <PortalCard title="Hoạt động (số tổng hợp, không có thông tin cá nhân)">
          <KPIGrid
            labels={[
              'Học viên đang học',
              'Chờ sát hạch',
              'Đang thi lại',
              'Tỷ lệ đạt kỳ gần nhất',
              'Lưu lượng theo giáo viên',
            ]}
          />
        </PortalCard>
      ) : (
        <>
          <PortalCard title="Cơ cấu doanh thu, chi phí năm">
            <PortalMetric label="Doanh thu" value={money(revenue)} percent={100} />
            <PortalMetric label="Chi phí" value={money(cost)} percent={(cost / revenue) * 100} />
          </PortalCard>
          <PreviewTable section={{ title: 'Tiền thu hộ năm', columns: ['Khoản', 'Số tiền'] }} />
        </>
      )}
    </div>
  );
}
function TeacherPreview() {
  const teacher = teachers[0];
  const exams = teacherStudents.filter((s) => s.step === 7 || s.step === 8);
  return (
    <PhonePortal>
      <PortalBanner
        headingLevel="h2"
        title={teacher.name}
        subtitle={`Giáo viên mẫu · ${teacher.vehicle} · Hạng ${teacher.grade} · GP còn hạn`}
      />
      <PortalCard title="Kỳ sát hạch">
        {exams.length ? (
          exams.map((s) => (
            <div key={s.code} className="space-y-1 rounded-lg border p-3 text-sm">
              <strong>{studentLabel(s)}</strong>
              <p>
                {s.sbd} · {s.step === 8 ? 'Thi lại H+Đ' : 'L+H+Đ'} · {money(450000)}
              </p>
              <Badge tone="warning">Lệ phí cần đối chiếu</Badge>
            </div>
          ))
        ) : (
          <NoData children="Không có học viên được phân công chờ thi trong dữ liệu mẫu" />
        )}
        <Button className="w-full" disabled>
          Đăng ký giờ tập sân cho học viên
        </Button>
      </PortalCard>
      <PortalCard title="Giờ tập đã đăng ký">
        {exams.length ? (
          <p className="text-sm">08/12/2026 · 08:00–10:00 · DEMO-SH-12 · {exams[0].name}</p>
        ) : (
          <NoData children="Chưa có lịch tập sân mẫu" />
        )}
      </PortalCard>
      <PortalCard title="Học viên được phân công">
        <Button className="w-full" variant="outline" disabled>
          In thẻ học viên của tôi
        </Button>
        {teacherStudents.map((s) => (
          <div key={s.code} className="space-y-3 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <b>{studentLabel(s)}</b>
              <Badge tone={s.alert === 'Đủ hồ sơ' ? 'success' : 'warning'}>{s.alert}</Badge>
            </div>
            <p className="text-muted-foreground">
              {s.course} · Bước {s.step}
            </p>
            <PortalMetric label="DAT" value={s.dat + ' km'} percent={(s.dat / 810) * 100} />
            <PortalMetric
              label="Cabin"
              value={s.cabin + ' / 2 giờ'}
              percent={(s.cabin / 2) * 100}
            />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled>
                Hồ sơ – chụp giấy tờ
              </Button>
              <Button variant="outline" disabled>
                Tải ảnh thẻ
              </Button>
            </div>
          </div>
        ))}
      </PortalCard>
    </PhonePortal>
  );
}
function StudentPreview() {
  const s = studentSelf;
  return (
    <PhonePortal>
      <PortalBanner
        headingLevel="h2"
        title={s.name}
        subtitle={`${s.code} · ${s.course} · Hạng ${s.grade}`}
      />
      <PortalCard title="Bạn đang ở bước">
        <StageTimeline step={s.step} />
      </PortalCard>
      <PortalCard title="Cần làm">
        <Badge tone="warning">
          {s.alert === 'Đủ hồ sơ' ? 'Hoàn thành giờ Cabin và DAT' : s.alert}
        </Badge>
        <p className="text-sm">Kiểm tra lịch học và liên hệ giáo viên {s.teacher}.</p>
      </PortalCard>
      <PortalCard title="Lịch chạy DAT">
        <p className="font-semibold">10/12/2026 · 08:00 – 10:00</p>
        <p className="text-sm text-muted-foreground">
          {s.vehicle} · {s.teacher}
        </p>
      </PortalCard>
      <PortalCard title="Kỳ sát hạch">
        <Badge tone="neutral">{s.step >= 7 ? 'Đã có lịch' : 'Chưa đăng ký'}</Badge>
        <p className="text-sm">Số báo danh được cấp sau khi đủ điều kiện.</p>
      </PortalCard>
      <PortalCard title="Tiến độ học">
        <PortalMetric label="Lý thuyết trực tuyến" value={s.theory + '%'} percent={s.theory} />
        <PortalMetric label="Cabin" value={s.cabin + ' / 2 giờ'} percent={(s.cabin / 2) * 100} />
        <PortalMetric
          label="DAT – quãng đường"
          value={s.dat + ' / 810 km'}
          percent={(s.dat / 810) * 100}
        />
        <PortalMetric label="DAT – giờ ban đêm" value="1 / 3 giờ" percent={100 / 3} />
        <PortalMetric label="DAT – số tự động" value="2 / 4 giờ" percent={50} />
      </PortalCard>
      <PortalCard title="Kết quả sát hạch">
        <p className="text-sm">Chưa có kỳ thi hoàn thành. Kết quả sẽ xuất hiện sau khi chốt kỳ.</p>
      </PortalCard>
      <PortalCard title="Liên hệ trung tâm">
        <strong>Trung tâm đào tạo lái xe mẫu</strong>
        <p className="text-sm text-muted-foreground">
          Liên hệ qua giáo viên phụ trách: {s.teacher}
        </p>
      </PortalCard>
    </PhonePortal>
  );
}
function InvestorPreview({ openForm }: { openForm: () => void }) {
  const schema = HTML_SCREEN_SCHEMA;
  return (
    <div className="space-y-4">
      <Button onClick={openForm}>
        <Plus size={16} />
        Nộp hồ sơ học viên
      </Button>
      <KPIGrid
        labels={[
          'Xe',
          'Giáo viên đang dạy',
          'Điểm lưu lượng',
          'Lệ phí kỳ sát hạch tới còn phải nộp',
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <PreviewTable
          role="INVESTOR"
          section={{
            title: 'Lưu lượng các khoá sắp khai giảng',
            columns: ['Khoá', 'Được nộp', 'Đã nộp', 'Còn'],
          }}
        />
        <PortalCard title="Cảnh báo">
          {groupStudents
            .filter((s) => s.alert !== 'Đủ hồ sơ')
            .map((s) => (
              <div key={s.code} className="border-b py-2 text-sm">
                <strong>{s.name}</strong>
                <p>{s.alert}</p>
              </div>
            ))}
        </PortalCard>
      </div>
      <PreviewTable role="INVESTOR" section={schema.submissions!.sections![0]} />
      <PreviewTable
        role="INVESTOR"
        section={{
          title: 'Học viên của nhóm ở kỳ sát hạch',
          columns: ['SBD', 'Học viên', 'Nội dung', 'Còn phải nộp'],
        }}
      />
      <PreviewTable
        role="INVESTOR"
        section={{ ...schema.students!.sections![0], title: 'Học viên của nhóm' }}
      />
      <PreviewTable
        role="INVESTOR"
        section={{ ...schema.vehicles!.sections![0], title: 'Xe của nhóm' }}
      />
      <PreviewTable
        role="INVESTOR"
        section={{ ...schema.teachers!.sections![0], title: 'Giáo viên của nhóm' }}
      />
    </div>
  );
}
function ImportPreview() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[
        'Danh sách xe tập lái',
        'Danh sách giáo viên',
        'Tổng hợp học lý thuyết trực tuyến',
        'Tiến độ DAT',
        'Danh sách vi phạm C08',
        'Số báo danh kỳ sát hạch',
      ].map((label, index) => (
        <PortalCard key={label} title={label}>
          <Badge tone={index % 3 === 1 ? 'warning' : 'success'}>
            {index % 3 === 1 ? 'Cần kiểm tra' : 'Đã kiểm tra tệp mẫu'}
          </Badge>
          <p className="text-sm">DEMO-import-{index + 1}.xlsx</p>
          <p className="text-xs text-muted-foreground">
            {[6, 6, 36, 12, 4, 8][index]} dòng · {index % 3 === 1 ? 2 : 0} lỗi · không ghi dữ liệu
          </p>
          <Button disabled>Chọn tệp Excel</Button>
        </PortalCard>
      ))}
      <PortalCard title="Kết nối tự động (đang chờ nhà cung cấp)">
        {['BA GPS (DAT)', 'Phần mềm Cục Đường bộ', 'Phần mềm của Sở', 'Cabin học lái'].map(
          (label) => (
            <div key={label} className="flex justify-between gap-3 border-b py-2 text-sm">
              <span>{label}</span>
              <span className="text-muted-foreground">Chờ tích hợp</span>
            </div>
          ),
        )}
      </PortalCard>
      <PortalCard title="Sao lưu dữ liệu">
        <p className="text-sm text-muted-foreground">
          Bản xem thử không sao lưu hoặc khôi phục dữ liệu nghiệp vụ.
        </p>
        <div className="flex gap-2">
          <Button disabled variant="outline">
            Sao chép dữ liệu
          </Button>
          <Button disabled variant="outline">
            Dán dữ liệu đã sao lưu
          </Button>
        </div>
      </PortalCard>
    </div>
  );
}
export default function RolePreviewScreen({
  role,
  page,
  model = 'INDEPENDENT',
}: {
  role: PreviewRole;
  page: PreviewPage;
  model?: OrgModelKind;
}) {
  const [opened, setOpened] = useState<PreviewForm | null>(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  if (page.id === 'workspace') return null;
  const id: HtmlPage = page.id;
  const definition = roleDefinition(role);
  const schema = HTML_SCREEN_SCHEMA[id];
  const board = isReadOnlyRole(role);
  const councilPage = id === 'resolutions' || id === 'school-council';
  const canRecordResolution = page.current && councilPage
    && hasPermission(resolvePermissions(definition.currentRole ?? undefined, []), 'resolution:manage');
  const canShowForms = !board && !(role === 'TEACHER' && id === 'documents');
  const forms = canShowForms ? (schema?.forms ?? []) : [];
  const primary = board && canRecordResolution ? recordResolutionForm : primaryPreviewForm(role, id, forms, page.current);
  const secondaryForms = forms.filter((form) => form !== primary);
  const actions = (schema?.actions ?? []).filter(
    (action) => !board || action.startsWith('Sao chép') || action === 'In báo cáo',
  );
  const gap = page.gap ?? HTML_GAPS[id];
  const Icon = adminNavigationIcons[id] ?? LayoutGrid;
  const otherFilters = schema?.filters?.filter((label) => !label.startsWith('Tìm')) ?? [];
  const filterOptions = (label: string) => [
    ...new Set(
      (schema?.sections ?? [])
        .flatMap((section) => {
          const index = filterIndex(section, label);
          return index < 0
            ? []
            : fixtureRows(section, role, model).map((row) =>
                label === 'Năm'
                  ? (row[String(index)].match(/20\d{2}/)?.[0] ?? '')
                  : label === 'Tháng'
                    ? (row[String(index)].match(/^\d{2}\/(\d{2})/)?.[1] ?? '')
                    : row[String(index)],
              );
        })
        .filter(Boolean),
    ),
  ];
  return (
    <section className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <p className="ops-eyebrow">{definition.label}</p>
          <div className="ops-title-line">
            <span className="ops-title-icon">
              <Icon size={23} strokeWidth={1.75} />
            </span>
            <h1>{page.label || HTML_PAGES[id].label}</h1>
          </div>
          <p>{definition.scope}</p>
        </div>
        {primary && (
          <Button className="ops-primary-action" onClick={() => setOpened(primary)}>
            <Plus size={17} />
            {primary.title}
          </Button>
        )}
      </header>
      <details
        className="ops-preview-note ops-preview-status"
        data-blocked={!page.current || !!gap}
      >
        <summary>
          {gap ? (
            <Info size={16} aria-hidden="true" />
          ) : (
            <LockKeyhole size={16} aria-hidden="true" />
          )}
          <strong>
            {!page.current
              ? 'Chưa có phân hệ hoặc quyền tương ứng'
              : gap
                ? 'Chưa có đủ dữ liệu'
                : 'Có thể xem theo quyền được cấp'}
          </strong>
          <span className="ops-preview-detail-label">Chi tiết</span>
          <ChevronDown className="ops-preview-chevron" size={16} aria-hidden="true" />
        </summary>
        <div className="ops-preview-status-body">
          {gap && (
            <p>
              {id === 'my-group'
                ? 'Cảnh báo, lịch sát hạch, số báo danh và lệ phí hiển thị theo nhóm phụ trách.'
                : id === 'my-teaching'
                  ? 'Thông tin xe, giấy phép tập lái và lịch sát hạch hiển thị theo phân công.'
                  : gap}
            </p>
          )}
        </div>
      </details>
      {id === 'hdqt' || id === 'finance' || id === 'school-board-finance' || id === 'school-finance-overview' ? (
        <FinanceDashboard board={id === 'hdqt' || id === 'school-board-finance'} />
      ) : id === 'my-teaching' ? (
        <TeacherPreview />
      ) : id === 'my-learning' ? (
        <StudentPreview />
      ) : id === 'my-group' ? (
        <InvestorPreview
          openForm={() =>
            setOpened({
              ...submissionForm,
              fields: submissionForm.fields.filter((f) => f.label !== 'Nhà đầu tư'),
            })
          }
        />
      ) : id === 'imports' ? (
        <ImportPreview />
      ) : (
        <>
          {id === 'overview' && (
            <>
              <KPIGrid
                labels={[
                  'Học viên',
                  'Khoá học',
                  'Xe tập lái',
                  'Giáo viên',
                  'Lưu lượng',
                  'Việc cần xử lý',
                ]}
              />
              <div className="ops-overview-split">
                <PipelineOverview
                  title="Hành trình đào tạo"
                  labels={HTML_STAGE_LABELS}
                  counts={stageCounts}
                />
                <section className="ops-quick-panel">
                  <h2>Điều hành hôm nay</h2>
                  <p className="text-sm text-muted-foreground">
                    Truy cập các phân hệ được cấu hình cho vai trò này.
                  </p>
                  {previewGroups(role, model)
                    .flatMap((g) => g.pages)
                    .filter((p) =>
                      ['alerts', 'students', 'courses', 'cabins', 'exams'].includes(p.id),
                    )
                    .map((p) => (
                      <Link key={p.id} to={rolePreviewPath(role, p.id)}>
                        <span>{p.label}</span>
                        <ArrowUpRight size={16} />
                      </Link>
                    ))}
                  <h3>Việc cần xử lý</h3>
                  {students
                    .filter((s) => s.alert !== 'Đủ hồ sơ')
                    .slice(0, 3)
                    .map((s) => (
                      <p key={s.code} className="text-sm">
                        {s.name} · {s.alert}
                      </p>
                    ))}
                </section>
              </div>
            </>
          )}
          {id === 'workflow' && (
            <PipelineOverview
              title="Phân bố theo bước đào tạo"
              labels={HTML_STAGE_LABELS}
              counts={stageCounts}
            />
          )}
          {id.startsWith('school-') && !schema?.sections?.length && !forms.length && (
            <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              Chưa có dữ liệu mô phỏng phù hợp cho màn hình này. Không dùng dữ liệu mẫu để xác nhận nghiệp vụ thật.
            </div>
          )}
          {!schema?.sections?.length && secondaryForms.length > 0 && (
            <div className="ui-page-actions">
              {secondaryForms.map((f) => (
                <Button key={f.title} variant="outline" onClick={() => setOpened(f)}>
                  {f.title}
                </Button>
              ))}
            </div>
          )}
          {schema?.sections?.map((section, index) => (
            <PreviewTable
              key={section.title}
              section={section}
              role={role}
              model={model}
              search={search}
              filters={filters}
              hideSearch={index > 0}
              hideTitle={
                schema.sections?.length === 1 && normalize(section.title) === normalize(page.label)
              }
              externalSearch={index === 0 ? { value: search, onChange: setSearch } : undefined}
              filterFields={
                index === 0 && otherFilters.length > 0 ? (
                  <>
                    {otherFilters.map((label) => (
                      <label className="ui-sort-choice" key={label}>
                        <span>{label}</span>
                        <Select
                          aria-label={label}
                          value={filters[label] ?? ''}
                          disabled={!filterOptions(label).length}
                          onChange={(e) => setFilters((f) => ({ ...f, [label]: e.target.value }))}
                        >
                          <option value="">
                            {filterOptions(label).length ? 'Tất cả' : 'Chưa có dữ liệu lọc'}
                          </option>
                          {filterOptions(label).map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ))}
                  </>
                ) : undefined
              }
              onResetFilters={
                index === 0
                  ? () => {
                      setFilters({});
                      setSearch('');
                    }
                  : undefined
              }
              toolbarActions={
                index === 0 ? (
                  <>
                    {secondaryForms.map((f) => (
                      <Button key={f.title} variant="outline" onClick={() => setOpened(f)}>
                        {f.title}
                      </Button>
                    ))}
                    {actions.length === 1 ? (
                      <Button variant="outline" disabled title="Chỉ xem, chưa có thao tác thật">
                        {actions[0]}
                      </Button>
                    ) : actions.length > 1 ? (
                      <Dropdown
                        label="Thao tác"
                        items={actions.map((action) => ({
                          label: action,
                          disabled: true,
                          onSelect: () => {},
                        }))}
                      />
                    ) : null}
                  </>
                ) : undefined
              }
            />
          ))}
          {!schema?.sections?.length && actions.length > 0 && (
            <div className="ui-page-actions">
              {actions.map((action) => (
                <Button key={action} variant="outline" disabled>
                  {action}
                </Button>
              ))}
            </div>
          )}
          {id === 'exams' && (
            <PortalCard title="Tỷ lệ đạt từng phần">
              {['Lý thuyết', 'Sa hình', 'Đường trường'].map((label, i) => (
                <PortalMetric
                  key={label}
                  label={label}
                  value={[100, 80, 75][i] + '%'}
                  percent={[100, 80, 75][i]}
                />
              ))}
            </PortalCard>
          )}
        </>
      )}
      <PreviewFormDialog value={opened} role={role} onClose={() => setOpened(null)} />
    </section>
  );
}
