import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Download,
  Check,
  Trash2,
  Search,
  Eye,
  Pencil,
  Info,
  Layers,
  ArrowLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { AdminShell } from '@/components/layout/AdminShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Badge,
  Checkbox,
  DatePicker,
  Dropdown,
  PersonCell,
  SearchSelect,
  Switch,
  Tabs,
  Tooltip,
} from '@/components/ui/premium-controls';
import { CalendarDatePicker } from '@/components/ui/calendar-date-picker';
import { Field, Select } from '@/components/shared/Field';
import { DataTable } from '@/components/shared/DataTable';
import { ServerTable } from '@/components/shared/ServerTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { FormDialog } from '@/components/shared/FormDialog';
import { Drawer } from '@/components/shared/Drawer';
import { Skeleton, EmptyState } from '@/components/shared/Feedback';
import { appRoutes } from '@/configs/app-routes';

const sampleRows = [
  { id: 'DEMO-001', name: 'Nguyễn Văn An', license: 'B', status: 'Đang đào tạo', tone: 'success' },
  { id: 'DEMO-002', name: 'Trần Minh Anh', license: 'C1', status: 'Chờ duyệt', tone: 'warning' },
  { id: 'DEMO-003', name: 'Lê Hoàng Nam', license: 'B', status: 'Thiếu hồ sơ', tone: 'danger' },
  {
    id: 'DEMO-004',
    name: 'Phạm Mai Linh',
    license: 'B tự động',
    status: 'Hoàn thành',
    tone: 'info',
  },
] as const;
type Sample = (typeof sampleRows)[number];
const choices = [
  { value: 'B', label: 'Hạng B', group: 'Đào tạo ô tô', description: 'Số sàn' },
  { value: 'BA', label: 'Hạng B tự động', group: 'Đào tạo ô tô', description: 'Số tự động' },
  { value: 'C1', label: 'Hạng C1', group: 'Đào tạo xe tải' },
];
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="ui-showcase-section">
      <header>
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      <div className="ui-showcase-body">{children}</div>
    </section>
  );
}
export default function ComponentShowcase() {
  const [choice, setChoice] = useState('B'),
    [calendarDate, setCalendarDate] = useState('2026-12-07'),
    [active, setActive] = useState<'all' | 'active'>('all'),
    [modal, setModal] = useState(false),
    [drawer, setDrawer] = useState<Sample | null>(null),
    [checked, setChecked] = useState(true),
    [enabled, setEnabled] = useState(false),
    [pending, setPending] = useState(false),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [size, setSize] = useState(10),
    [confirmDemo, setConfirmDemo] = useState<'warning' | 'destructive' | null>(null),
    [confirmPending, setConfirmPending] = useState(false);
  const columns = useMemo<ColumnDef<Sample>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Học viên',
        cell: ({ row }) => <PersonCell name={row.original.name} detail={row.original.id} />,
      },
      { accessorKey: 'license', header: 'Hạng' },
      {
        accessorKey: 'status',
        header: 'Trạng thái',
        cell: ({ row }) => <Badge tone={row.original.tone}>{row.original.status}</Badge>,
      },
      {
        id: 'actions',
        header: 'Thao tác',
        cell: ({ row }) => (
          <div className="ui-row-actions">
            <Button
              variant="ghost"
              size="icon"
              aria-label={'Xem ' + row.original.name}
              onClick={() => setDrawer(row.original)}
            >
              <Eye size={17} />
            </Button>
            <Dropdown
              compact
              label={'Thao tác ' + row.original.name}
              items={[
                {
                  label: 'Xem hồ sơ',
                  icon: <Eye size={16} />,
                  onSelect: () => setDrawer(row.original),
                },
                { label: 'Chỉnh sửa', icon: <Pencil size={16} />, onSelect: () => setModal(true) },
                {
                  label: 'Xóa',
                  icon: <Trash2 size={16} />,
                  danger: true,
                  onSelect: () => setConfirmDemo('destructive'),
                },
              ]}
            />
          </div>
        ),
      },
    ],
    [],
  );
  const shown = sampleRows.filter((row) => active === 'all' || row.tone === 'success');
  const serverRows = sampleRows.filter((row) =>
    row.name.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi')),
  );
  if (!import.meta.env.DEV) return null;
  return (
    <AdminShell
      groups={[
        {
          title: 'Design system',
          items: [
            {
              id: 'component-showcase',
              label: 'Component Showcase',
              to: appRoutes.componentShowcase,
              icon: Layers,
            },
            {
              id: 'role-preview',
              label: 'Xem theo vai trò',
              to: appRoutes.rolePreview,
              icon: ArrowLeft,
            },
          ],
        },
      ]}
      home={appRoutes.componentShowcase}
      title="Component Showcase"
      group="Bản xem thử"
      preview
    >
      <div className="ui-showcase">
        <header className="ui-showcase-hero">
          <div>
            <p className="ops-eyebrow">DTLX360 / UI KIT V2</p>
            <h1>Component Showcase</h1>
            <p>
              Thử trực tiếp thiết kế và trạng thái component. Dữ liệu minh họa chỉ tồn tại trong
              các ví dụ minh họa, không lưu vào hồ sơ nghiệp vụ.
            </p>
          </div>
          <Badge tone="info">Bản xem thử</Badge>
        </header>
        <Section
          title="Bảng dữ liệu"
          description="Danh tính, trạng thái, sắp xếp, tìm kiếm và phân trang."
        >
          <Tabs
            label="Lọc bảng minh họa"
            value={active}
            onChange={setActive}
            items={[
              { value: 'all', label: 'Tất cả học viên' },
              { value: 'active', label: 'Đang đào tạo' },
            ]}
          />
          <DataTable
            data={[...shown]}
            columns={columns}
            preferenceKey="showcase-v4"
            getRowId={(row) => row.id}
            contextActions={(row) => (
              <>
                <Button variant="outline" onClick={() => setDrawer(row)}>
                  <Eye size={16} />
                  Xem bản ghi
                </Button>
                <Button variant="outline" onClick={() => setModal(true)}>
                  <Pencil size={16} />
                  Sửa minh họa
                </Button>
              </>
            )}
          />
        </Section>
        <div className="ui-showcase-grid">
          <Section title="Buttons" description="Phân cấp thao tác, kích thước và trạng thái.">
            <div className="ui-showcase-row">
              <Button onClick={() => setModal(true)}>
                <Plus size={16} />
                Thêm hồ sơ
              </Button>
              <Button variant="outline" onClick={() => toast.info('Chỉ minh họa xuất dữ liệu')}>
                <Download size={16} />
                Xuất Excel
              </Button>
              <Button variant="soft" onClick={() => toast.success('Đã xác nhận minh họa')}>
                <Check size={16} />
                Xác nhận
              </Button>
              <Button variant="destructive" onClick={() => toast.error('Thông báo lỗi minh họa')}>
                <Trash2 size={16} />
                Xóa
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Tìm kiếm"
                onClick={() => toast.info('Tìm kiếm minh họa')}
              >
                <Search size={17} />
              </Button>
            </div>
            <div className="ui-showcase-row">
              <Button size="sm" onClick={() => toast.info('Nút nhỏ')}>
                Small
              </Button>
              <Button size="lg" onClick={() => toast.info('Nút lớn')}>
                Large
              </Button>
              <Button loading>Đang xử lý</Button>
              <Button disabled variant="outline">
                Không khả dụng
              </Button>
            </div>
          </Section>
          <Section
            title="Input & validation"
            description="Label, helper text, focus, invalid và disabled."
          >
            <Field label="Họ và tên" required hint="Nhập đúng theo CCCD">
              <Input defaultValue="Nguyễn Văn An" />
            </Field>
            <Field label="Email" error="Email chưa đúng định dạng">
              <Input defaultValue="hocvien" type="email" />
            </Field>
            <Field label="Mã hồ sơ">
              <Input disabled value="DEMO-001" readOnly />
            </Field>
          </Section>
          <Section
            title="Select, Dropdown & Date"
            description="Native select an toàn cho form và bộ chọn tìm kiếm có nhóm."
          >
            <Field label="Hạng đào tạo">
              <Select value={choice} onChange={(e) => setChoice(e.target.value)}>
                {choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <p className="mb-2 text-sm font-semibold">Tìm hạng đào tạo</p>
              <SearchSelect
                label="Chọn hạng đào tạo"
                value={choice}
                choices={choices}
                onChange={setChoice}
              />
            </div>
            <Field label="Ngày khai giảng">
              <CalendarDatePicker
                aria-label="Ngày khai giảng"
                value={calendarDate}
                onValueChange={setCalendarDate}
              />
            </Field>
            <Dropdown
              items={[
                {
                  label: 'Xem hồ sơ',
                  icon: <Eye size={16} />,
                  onSelect: () => setDrawer(sampleRows[0]),
                },
                { label: 'Chỉnh sửa', icon: <Pencil size={16} />, onSelect: () => setModal(true) },
                {
                  label: 'Xóa',
                  icon: <Trash2 size={16} />,
                  danger: true,
                  onSelect: () => toast.error('Chỉ thao tác minh họa'),
                },
              ]}
            />
          </Section>
          <Section
            title="Badge, Checkbox & Switch"
            description="Màu theo ngữ nghĩa và trạng thái tương tác."
          >
            <div className="ui-showcase-row">
              {sampleRows.map((row) => (
                <Badge key={row.id} tone={row.tone}>
                  {row.status}
                </Badge>
              ))}
              <Badge>Chưa cập nhật</Badge>
            </div>
            <Checkbox
              label="Đã tiếp nhận hồ sơ"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <Checkbox label="Không khả dụng" disabled />
            <Switch
              label="Bật thông báo minh họa"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            <Tooltip text="Chỉ là dữ liệu kiểm tra UI Kit">
              <Info size={18} />
              <span className="ml-2 text-sm">Thông tin trợ giúp</span>
            </Tooltip>
          </Section>
          <Section
            title="Modal & Drawer"
            description="Tập trung vào biểu mẫu hoặc chi tiết, hỗ trợ Escape."
          >
            <div className="ui-showcase-row">
              <Button onClick={() => setModal(true)}>Mở biểu mẫu</Button>
              <Button variant="outline" onClick={() => setDrawer(sampleRows[0])}>
                Xem chi tiết
              </Button>
            </div>
          </Section>
          <Section
            title="Skeleton & Toast"
            description="Hiển thị đúng trạng thái đang tải, lỗi và thành công."
          >
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <div className="ui-showcase-row">
              <Button
                variant="soft"
                onClick={() =>
                  toast.success('Hoàn thành', { description: 'Dữ liệu minh họa đã được xử lý.' })
                }
              >
                Success
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast.error('Không thể thực hiện', { description: 'Ví dụ trạng thái lỗi.' })
                }
              >
                Error
              </Button>
              <Button variant="outline" onClick={() => toast.warning('Cần kiểm tra hồ sơ')}>
                Warning
              </Button>
            </div>
            <EmptyState title="Chưa có bản ghi" />
          </Section>
        </div>
        <Section
          title="Action & Interaction V3"
          description="Thử xác nhận thao tác trên dữ liệu minh họa."
        >
          <div className="ui-showcase-row">
            <Button variant="success" onClick={() => toast.success('Minh họa duyệt thành công')}>
              Duyệt hồ sơ
            </Button>
            <Button variant="warning" onClick={() => setConfirmDemo('warning')}>
              Chốt kỳ minh họa
            </Button>
            <Button variant="destructive" onClick={() => setConfirmDemo('destructive')}>
              Xóa minh họa
            </Button>
          </div>
          <Button variant="outline" onClick={() => setConfirmDemo('destructive')}>
            Mở xác nhận
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setConfirmPending(true);
              setConfirmDemo('destructive');
              window.setTimeout(() => setConfirmPending(false), 2200);
            }}
          >
            Thử trạng thái đang xử lý
          </Button>
        </Section>
        <Section
          title="Server Table"
          description="Bảng sử dụng dữ liệu minh họa."
        >
          <Switch
            label="Mô phỏng trạng thái đang tải"
            checked={pending}
            onChange={(e) => setPending(e.target.checked)}
          />
          <ServerTable
            data={serverRows.slice((page - 1) * size, page * size)}
            meta={{
              total: serverRows.length,
              total_pages: Math.max(1, Math.ceil(serverRows.length / size)),
              page,
              per_page: size,
            }}
            columns={[
              {
                id: 'name',
                header: 'Học viên',
                cell: (row) => <PersonCell name={row.name} detail={row.id} />,
              },
              {
                id: 'status',
                header: 'Trạng thái',
                cell: (row) => <Badge tone={row.tone}>{row.status}</Badge>,
              },
              {
                id: 'actions',
                header: 'Thao tác',
                cell: (row) => (
                  <Button variant="outline" onClick={() => setDrawer(row)}>
                    <Eye size={16} />
                    Xem hồ sơ mẫu
                  </Button>
                ),
              },
            ]}
            preferenceKey="showcase-server-v4"
            toolbar={
              <SearchSelect
                label="Lọc hạng mẫu"
                value={choice}
                choices={choices}
                onChange={setChoice}
              />
            }
            rowKey={(row) => row.id}
            isPending={pending}
            isError={false}
            searchInput={search}
            onSearchInput={(v) => {
              setSearch(v);
              setPage(1);
            }}
            onToggleSort={() => {}}
            page={page}
            onPage={setPage}
            perPage={size}
            onPerPage={(v) => {
              setSize(v);
              setPage(1);
            }}
          />
        </Section>
        <p className="text-sm text-muted-foreground">
          <Link className="font-semibold text-primary" to={appRoutes.rolePreview}>
            Quay lại trang xem theo vai trò
          </Link>{' '}
          · Không sử dụng dữ liệu thật.
        </p>
      </div>
      <FormDialog
        open={modal}
        onOpenChange={setModal}
        title="Thêm hồ sơ minh họa"
        description="Không ghi dữ liệu thật"
        footer={
          <>
            <Button variant="outline" onClick={() => setModal(false)}>
              Hủy
            </Button>
            <Button
              onClick={() => {
                setModal(false);
                toast.success('Đã lưu minh họa');
              }}
            >
              Lưu minh họa
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Họ tên" required>
            <Input defaultValue="Nguyễn Văn An" />
          </Field>
          <Field label="Ngày sinh">
            <DatePicker />
          </Field>
        </div>
      </FormDialog>
      <ConfirmDialog
        open={!!confirmDemo}
        onOpenChange={(v) => {
          if (!v) setConfirmDemo(null);
        }}
        pending={confirmPending}
        title={confirmDemo === 'warning' ? 'Chốt kỳ minh họa?' : 'Xóa bản ghi minh họa?'}
        description="Chỉ kiểm tra giao diện; không ghi dữ liệu thật."
        tone={confirmDemo ?? 'destructive'}
        confirmLabel={confirmDemo === 'warning' ? 'Chốt kỳ' : 'Xóa bản ghi'}
        onConfirm={() => {
          setConfirmDemo(null);
          toast.success('Đã xác nhận minh họa');
        }}
      />
      <Drawer
        open={!!drawer}
        onOpenChange={(v) => {
          if (!v) setDrawer(null);
        }}
        title="Chi tiết hồ sơ"
        description="Dữ liệu mẫu trong UI Kit"
      >
        {drawer && (
          <div className="space-y-4">
            <PersonCell name={drawer.name} detail={drawer.id} />
            <Badge tone={drawer.tone}>{drawer.status}</Badge>
            <p className="text-sm">Hạng đào tạo: {drawer.license}</p>
            <Button variant="outline" onClick={() => setDrawer(null)}>
              Đóng
            </Button>
          </div>
        )}
      </Drawer>
    </AdminShell>
  );
}