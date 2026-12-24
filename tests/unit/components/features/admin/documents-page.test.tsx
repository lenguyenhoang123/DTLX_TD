import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import type { ChangeEvent, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import type { Document } from '@/api/models';
import { DocumentsPage } from '@/components/features/admin/documents/DocumentsPage';
import { MetaFieldset } from '@/components/features/admin/documents/MetaFieldset';
import { SUBJECT_OPTIONS } from '@/components/features/admin/documents/document-helpers';
import { EMPTY_META, metaPatch, type MetaFields } from '@/components/features/admin/documents/document-metadata';

interface ConfirmCapture {
  title?: string;
  description?: string;
  confirmLabel?: string;
  open?: boolean;
}

const mock = vi.hoisted(() => ({
  permissions: new Set(['document:read', 'document:write', 'course:read']),
  docs: [] as Document[],
  selects: new Map<string, SelectHTMLAttributes<HTMLSelectElement>>(),
  inputs: new Map<string, InputHTMLAttributes<HTMLInputElement>>(),
  confirmProps: [] as ConfirmCapture[],
  updateCalls: [] as unknown[],
  deleteCalls: [] as unknown[],
}));

vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (select: (state: unknown) => unknown) =>
      select({ permissions: mock.permissions, user: { role: 'SYSTEM_ADMIN' } }),
    { getState: () => ({ status: 'idle' }) },
  ),
}));

vi.mock('@/api/endpoints/documents/documents', () => ({
  useListDocuments: () => ({
    data: {
      data: mock.docs,
      meta: { total: mock.docs.length, total_pages: 1, page: 1, per_page: 10 },
    },
    isPending: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
  useDeleteDocument: () => ({
    isPending: false,
    mutateAsync: async (args: unknown) => {
      mock.deleteCalls.push(args);
    },
  }),
  useUpdateDocument: () => ({
    isPending: false,
    mutateAsync: async (args: unknown) => {
      mock.updateCalls.push(args);
    },
  }),
  useUploadDocument: () => ({ isPending: false, mutateAsync: async () => undefined }),
  useGetDocument: () => ({
    data: { data: mock.docs[0] },
    isPending: false,
    isError: false,
    error: null,
  }),
  downloadDocument: async () => ({ data: { url: '' } }),
}));

vi.mock('@/components/features/admin/documents/useCourseOptions', () => ({
  useCourseOptions: () => [],
}));

// Bắt onChange/value của Select/Input để mô phỏng chọn môn ngay trong SSR (như cách
// finance-pages.test.tsx bắt rows của CopyTableButton).
vi.mock('@/components/shared/Field', () => ({
  Field: ({
    label,
    hint,
    children,
  }: {
    label?: string;
    hint?: string;
    children?: ReactNode;
  }) => (
    <label>
      {label}
      {children}
      {hint}
    </label>
  ),
  Select: (props: SelectHTMLAttributes<HTMLSelectElement>) => {
    const { children, ...rest } = props;
    if (props['aria-label']) mock.selects.set(props['aria-label'], props);
    return <select {...rest}>{children}</select>;
  },
  Input: (props: InputHTMLAttributes<HTMLInputElement>) => {
    if (props['aria-label']) mock.inputs.set(props['aria-label'], props);
    return <input {...props} />;
  },
}));

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: (props: ConfirmCapture) => {
    mock.confirmProps.push(props);
    return null;
  },
}));

const doc = (over: Record<string, unknown>): Document =>
  ({
    id: 'doc-1',
    category: 'LESSON_PLAN',
    title: 'Giáo án tín hiệu',
    course_code: 'B01',
    file_size: 2048,
    has_file: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-02T00:00:00Z',
    meta: {},
    ...over,
  }) as unknown as Document;

function resetCaptures() {
  mock.selects.clear();
  mock.inputs.clear();
  mock.confirmProps.length = 0;
  mock.updateCalls.length = 0;
  mock.deleteCalls.length = 0;
}

function renderPage() {
  resetCaptures();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function renderMeta(meta: MetaFields, changes: MetaFields[]) {
  resetCaptures();
  return renderToStaticMarkup(
    <MetaFieldset meta={meta} onChange={(m) => changes.push(m)} isRegulation={false} />,
  );
}

function fireSelect(label: string, value: string) {
  const handler = mock.selects.get(label)?.onChange as
    | ((e: ChangeEvent<HTMLSelectElement>) => void)
    | undefined;
  handler?.({ target: { value } } as unknown as ChangeEvent<HTMLSelectElement>);
}

function fireInput(label: string, value: string) {
  const handler = mock.inputs.get(label)?.onChange as
    | ((e: ChangeEvent<HTMLInputElement>) => void)
    | undefined;
  handler?.({ target: { value } } as unknown as ChangeEvent<HTMLInputElement>);
}

describe('Trang Giáo án, tài liệu đào tạo', () => {
  it('hiện tiêu đề, cột Môn và tên tệp gốc; trống môn thì gạch ngang', () => {
    mock.docs = [
      doc({
        id: 'doc-1',
        title: 'Giáo án tín hiệu',
        meta: {
          subject: 'Kỹ thuật lái xe',
          license_class: 'B',
          file_name: 'giao-an-tin-hieu.pdf',
        },
      }),
      doc({
        id: 'doc-2',
        category: 'FORM_TEMPLATE',
        title: 'Mẫu biểu đăng ký',
        course_code: undefined,
        meta: {},
      }),
    ];
    const html = renderPage();

    expect(html).toContain('<h1>Giáo án, tài liệu đào tạo</h1>');
    expect(html).toContain(
      'Giáo án theo từng khoá, giáo trình các môn, mẫu biểu. Tải lên một lần, giáo viên tải về theo khoá mình dạy.',
    );
    // Cột Môn + các cột/bộ lọc/tìm kiếm hiện có vẫn còn.
    expect(html).toContain('>Môn<');
    expect(html).toContain('Kỹ thuật lái xe');
    for (const text of [
      'Tên tài liệu',
      'Loại',
      'Khóa học',
      'Hạng',
      'Dung lượng',
      'Cập nhật',
      'Thao tác',
      'Loại tài liệu',
      'Hạng đào tạo',
      'Tìm theo tên tài liệu...',
      'Tải lên tài liệu',
      'Mẫu biểu đăng ký',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('—');
    // Tên tệp gốc hiện nhỏ, mờ, dưới tên tài liệu và không tràn ngang.
    expect(html).toMatch(
      /class="[^"]*break-all[^"]*text-xs[^"]*text-muted-foreground[^"]*"[^>]*>giao-an-tin-hieu\.pdf</,
    );
    expect(html).not.toMatch(/xoá mềm|file vật lý/i);
  });

  it('mở môn cũ ngoài danh sách ở dạng Khác và giữ nguyên khi lưu', () => {
    const oldSubject = 'Môn cũ ngoài danh sách';
    const changes: MetaFields[] = [];
    const html = renderMeta({ ...EMPTY_META, subject: oldSubject }, changes);

    expect(mock.selects.get('Môn học')?.value).toBe('__other__');
    expect(html).toContain('>Khác</option>');
    expect(mock.inputs.get('Tên môn khác')?.value).toBe(oldSubject);
    expect(html).toContain(`value="${oldSubject}"`);

    // Đang mở ở "Khác" mà chọn lại "Khác" thì không phát thay đổi nào:
    // meta hiện tại giữ nguyên chữ cũ, không bị xoá mất.
    fireSelect('Môn học', '__other__');
    expect(changes).toHaveLength(0);

    // Gõ lại đúng chữ cũ rồi lưu: meta.subject gửi đi vẫn là chữ cũ.
    fireInput('Tên môn khác', oldSubject);
    expect(changes.at(-1)?.subject).toBe(oldSubject);
    expect(metaPatch(changes.at(-1)!).subject).toBe(oldSubject);
  });

  it('chọn một môn có sẵn thì gửi đúng meta.subject', () => {
    const changes: MetaFields[] = [];
    const html = renderMeta({ ...EMPTY_META }, changes);

    for (const subject of SUBJECT_OPTIONS) {
      expect(html).toContain(`>${subject}</option>`);
    }
    expect(mock.selects.get('Môn học')?.value).toBe('');
    expect(mock.inputs.has('Tên môn khác')).toBe(false);

    fireSelect('Môn học', 'Mô phỏng tình huống giao thông');
    expect(changes.at(-1)?.subject).toBe('Mô phỏng tình huống giao thông');
    expect(metaPatch(changes.at(-1)!).subject).toBe('Mô phỏng tình huống giao thông');
  });

  it('chọn Khác mà để trống thì không gửi môn, như ô nhập cũ không bắt buộc', () => {
    const changes: MetaFields[] = [];
    renderMeta({ ...EMPTY_META }, changes);

    fireSelect('Môn học', '__other__');
    expect(changes.at(-1)?.subject).toBe('');
    expect(changes.at(-1)?.subject).not.toBe('__other__');
    expect(metaPatch(changes.at(-1)!)).not.toHaveProperty('subject');
  });

  it('lời xác nhận xoá viết bằng lời thường, không có chữ kỹ thuật', () => {
    mock.docs = [doc({ id: 'doc-1', title: 'Giáo án tín hiệu' })];
    renderPage();

    const confirm = mock.confirmProps.at(-1);
    expect(confirm?.title).toBe('Xoá tài liệu?');
    expect(confirm?.description).toContain('sẽ bị xoá khỏi danh sách');
    expect(confirm?.description).toContain('không còn tải xuống được nữa');
    expect(confirm?.description ?? '').not.toMatch(/xoá mềm|file vật lý|PATCH/i);
  });
});
