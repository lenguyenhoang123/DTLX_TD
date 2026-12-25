import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExamCandidateView, ExamSession } from '@/api/models';
import { IdentityDialog } from '@/components/features/admin/examination/IdentityDialog';
import {
  candidateColumns,
  filterCandidates,
  identityReminderText,
  identityStatusLabel,
  identityStatusTone,
} from '@/components/features/admin/examination/exam-meta';
import { certNoInput } from '@/components/features/admin/graduation/certificates/certificate-rows';
import { validateGplxIssuance } from '@/components/features/admin/graduation/certificates/GplxIssuanceDialog';

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  headers: undefined as undefined | Record<string, string>,
  buttons: [] as Array<{ disabled?: boolean; onClick?: () => void; children?: unknown }>,
}));

vi.mock('@/api/endpoints/examination/examination', () => ({
  useUpdateCandidateIdentity: (options: { request?: { headers?: Record<string, string> } }) => {
    mocks.headers = options.request?.headers;
    return { mutateAsync: mocks.mutateAsync, isPending: false };
  },
}));
vi.mock('@/lib/query-client', () => ({ queryClient: { invalidateQueries: vi.fn() } }));
vi.mock('@/components/shared/FormDialog', () => ({
  FormDialog: ({ children, footer }: { children: ReactNode; footer: ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
vi.mock('@/components/ui/button', () => ({
  Button: (props: { disabled?: boolean; onClick?: () => void; children?: ReactNode }) => {
    mocks.buttons.push(props);
    return <button disabled={props.disabled}>{props.children}</button>;
  },
}));

const CANDIDATE_ID = '11111111-1111-4111-8111-111111111111';
const session = { id: '22222222-2222-4222-8222-222222222222' } as ExamSession;
const candidate = (extra: Partial<ExamCandidateView>) =>
  ({ id: CANDIDATE_ID, version: 7, ...extra }) as ExamCandidateView;
const render = (c: ExamCandidateView) =>
  renderToStaticMarkup(<IdentityDialog session={session} candidate={c} onClose={() => undefined} />);
const saveButton = () => mocks.buttons.find((b) => b.children === 'Lưu định danh');

describe('hộp thoại định danh thí sinh', () => {
  beforeEach(() => {
    mocks.buttons = [];
    mocks.headers = undefined;
    mocks.mutateAsync.mockReset().mockResolvedValue({});
  });

  it('không xác thực được thì bắt nhập lý do, khoảng trắng không tính', async () => {
    const html = render(candidate({ identity_status: 'FAILED', identity_reason: '   ' }));
    expect(html).toContain('Vui lòng nhập lý do không xác thực được.');
    expect(saveButton()?.disabled).toBe(true);
    saveButton()?.onClick?.();
    await Promise.resolve();
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it('đã xác thực thì không hiện ô lý do và không gửi lý do cũ', () => {
    const html = render(candidate({ identity_status: 'VERIFIED', identity_reason: 'Lý do cũ' }));
    expect(html).not.toContain('Lý do không xác thực được');
    saveButton()?.onClick?.();
    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      id: session.id,
      cid: CANDIDATE_ID,
      data: { status: 'VERIFIED', reason: undefined },
    });
  });

  it('gửi If-Match theo phiên bản thí sinh và lý do đã bỏ khoảng trắng', () => {
    render(candidate({ identity_status: 'FAILED', identity_reason: '  Ảnh mờ ' }));
    expect(mocks.headers).toEqual({ 'If-Match': `"exam_candidates:${CANDIDATE_ID}:7"` });
    saveButton()?.onClick?.();
    expect(mocks.mutateAsync.mock.calls[0][0].data).toEqual({ status: 'FAILED', reason: 'Ảnh mờ' });
  });
});

describe('định danh trong danh sách thí sinh', () => {
  it('cột Định danh chỉ có ở kỳ sát hạch, đứng trước cột Kết quả', () => {
    expect(candidateColumns(true)).not.toContain('Định danh');
    const columns = candidateColumns(false);
    expect(columns.indexOf('Định danh')).toBe(columns.indexOf('Kết quả') - 1);
  });

  it('chỉ nhắc khi kỳ bắt buộc định danh và còn người chưa xác thực', () => {
    expect(identityReminderText(true, 3)).toContain('Còn 3 người chưa xác thực');
    expect(identityReminderText(true, 0)).toBeNull();
    expect(identityReminderText(false, 3)).toBeNull();
    expect(identityReminderText(undefined, 3)).toBeNull();
  });

  it('chưa xác thực chỉ thành màu cảnh báo khi kỳ bắt buộc', () => {
    expect(identityStatusTone(undefined, false)).toBe('muted');
    expect(identityStatusTone('UNVERIFIED', true)).toBe('warn');
    expect(identityStatusTone('FAILED', false)).toBe('bad');
    expect(identityStatusLabel(undefined)).toBe('Chưa xác thực');
  });

  it('lọc theo định danh, thí sinh chưa có dữ liệu tính là chưa xác thực', () => {
    const rows = [{ sbd: '1' }, { sbd: '2', identity_status: 'VERIFIED' }];
    const base = { text: '', owner: '', debtOnly: false };
    expect(filterCandidates(rows, { ...base, identityStatus: 'UNVERIFIED' })).toEqual([rows[0]]);
    expect(filterCandidates(rows, { ...base, identityStatus: '' })).toHaveLength(2);
  });
});

describe('số giấy xác nhận gợi ý', () => {
  it('điền sẵn số gợi ý khi chưa gõ, giữ chữ đã gõ và ô đã xóa trắng', () => {
    expect(certNoInput(undefined, ' 99999K26B001-B ')).toBe('99999K26B001-B');
    expect(certNoInput('SO-TAY', '99999K26B001-B')).toBe('SO-TAY');
    expect(certNoInput('', '99999K26B001-B')).toBe('');
    expect(certNoInput(undefined, undefined)).toBe('');
  });
});

describe('ghi nhận giấy phép sau thi', () => {
  const ok = {
    status: 'DELIVERED' as const,
    licenseNo: '123456789012',
    issuedDate: '2026-12-01',
    deliveredDate: '2026-12-10',
    today: '2026-12-25',
  };
  it.each([
    [{}, undefined],
    [{ deliveredDate: '2026-12-01' }, undefined],
    [{ licenseNo: ' ' }, 'Vui lòng nhập số GPLX.'],
    [{ status: 'ISSUED' as const, issuedDate: '', deliveredDate: '' }, 'Vui lòng nhập ngày cấp GPLX.'],
    [{ issuedDate: '2026-12-26', deliveredDate: '' }, 'Ngày cấp GPLX không được ở tương lai theo giờ Việt Nam.'],
    [{ deliveredDate: '2026-11-30' }, 'Ngày bàn giao bằng không được trước ngày cấp GPLX.'],
    [{ status: 'WAITING_ISSUANCE' as const, licenseNo: '', issuedDate: '', deliveredDate: '' }, undefined],
  ])('%o → %s', (change, message) => {
    expect(validateGplxIssuance({ ...ok, ...change })).toBe(message);
  });
});
