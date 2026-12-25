import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ApiOnlineAdmission } from '@/api/admissions';
import { OnlineAdmissionReviewDrawer } from '@/components/features/admin/students/admissions/OnlineAdmissionReviewDrawer';
import { courseFitsAdmission } from '@/components/features/admissions/admissions-domain';
import { ApiError } from '@/lib/api-error';

const mocks = vi.hoisted(() => ({ getAdmission: vi.fn(), reviewAdmission: vi.fn() }));

vi.mock('@/api/admissions', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/admissions')>(),
  useGetOnlineAdmission: mocks.getAdmission,
  useReviewOnlineAdmission: mocks.reviewAdmission,
}));

vi.mock('@/auth/org-meta', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/auth/org-meta')>(),
  useOrgModel: () => 'INDEPENDENT',
}));

vi.mock('@/stores/auth', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/stores/auth')>(),
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) =>
    select({ permissions: new Set(['student:manage']) }),
}));

const missingYears = 'Chưa khai số năm lái xe an toàn, bổ sung sau khi tiếp nhận';
const base: ApiOnlineAdmission = {
  id: 'admission-test',
  code: 'OL-TEST',
  full_name: 'Thí sinh mẫu',
  date_of_birth: '1990-05-15',
  cccd_number: '000000000001',
  phone: '0900000000',
  address: 'Địa chỉ mẫu',
  training_class_code: 'C-D',
  license_class: 'D',
  existing_license_class: 'C',
  documents: {},
  history: [],
  status: 'PENDING',
  status_label: 'Mới nộp',
  created_at: '2026-12-10T10:00:00+07:00',
  updated_at: '2026-12-10T10:00:00+07:00',
};

function render(admission: Partial<ApiOnlineAdmission> = {}, error: ApiError | null = null) {
  mocks.getAdmission.mockReturnValue({ data: { data: { ...base, ...admission } } });
  mocks.reviewAdmission.mockReturnValue({ isPending: false, error, variables: { id: base.id } });
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <OnlineAdmissionReviewDrawer admissionId={base.id} />
    </QueryClientProvider>,
  );
}

describe('thông tin nâng hạng khi xét duyệt hồ sơ trực tuyến', () => {
  it('hiện nơi cấp GPLX', () => {
    expect(render({ existing_license_issued_place: 'Nơi cấp mẫu' }))
      .toMatch(/Nơi cấp GPLX đã có<\/span><span[^>]*>Nơi cấp mẫu<\/span>/);
  });

  it('hiện 0 năm và không nhắc bổ sung khi thí sinh khai 0', () => {
    const html = render({ safe_driving_years: 0 });
    expect(html).toMatch(/Số năm lái xe an toàn<\/span><span[^>]*>0<\/span>/);
    expect(html).not.toContain(missingYears);
  });

  it.each([[false, 'Không'], [true, 'Có']] as const)('hiện lựa chọn tước GPLX %s', (value, label) => {
    expect(render({ license_revoked: value }))
      .toMatch(new RegExp(`Đã từng bị tước giấy phép</span><span[^>]*>${label}</span>`));
  });

  it('nhắc bổ sung số năm còn thiếu và vẫn cho phép xác nhận', () => {
    const html = render({ safe_driving_years: null });
    expect(html).toContain(missingYears);
    const submitButton = html.match(/<button\b[^>]*\btype="submit"[^>]*>/)?.[0];
    expect(submitButton).toBeDefined();
    expect(submitButton).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it('không nhắc việc bổ sung số năm cho hồ sơ học mới', () => {
    expect(render({ training_class_code: 'B', license_class: 'B' })).not.toContain(missingYears);
  });

  it('cảnh báo khi tệp chân dung có cờ độ phân giải thấp', () => {
    const photo = {
      file_key: 'portrait-test',
      title: 'Ảnh mẫu',
      uploaded_at: base.created_at,
      uploaded_by: 'test',
    };
    expect(render({
      documents: {
        portrait: { ...photo, has_paper: false, files: [{ ...photo, low_resolution: true }] },
      },
    })).toContain('Ảnh chân dung có độ phân giải thấp');
  });

  it('hiện nguyên câu của lỗi 409', () => {
    const message = 'Học viên đang học hạng D ở khóa K-TEST';
    expect(render({}, new ApiError({ status: 409, code: 'VERSION_CONFLICT', message })))
      .toContain(`>${message}</p>`);
  });

  it('hiện nguyên lỗi số năm bên cạnh số đã khai', () => {
    const message = 'Đã khai 1 năm lái xe an toàn, hạng C-D cần ít nhất 3 năm';
    const html = render({ safe_driving_years: 1 }, new ApiError({
      status: 422,
      code: 'VALIDATION_FAILED',
      message: 'Dữ liệu không hợp lệ',
      details: { safe_driving_years: message },
    }));
    expect(html).toContain(`>${message}</span>`);
  });

  it('khai thiếu số năm so với hạng thì không báo đạt điều kiện', () => {
    const eligibility = {
      passed: true, min_age: 27, applicant_age: 36, reference_label: 'Ngày kết thúc khóa K01',
      reference_date: '2027-03-11', eligible_from_date: '2017-05-15', is_upgrade: true,
      required_seniority_years: 3, reasons: [],
    } as unknown as ApiOnlineAdmission['eligibility'];
    const short = render({ eligibility, safe_driving_years: 1 });
    expect(short).toContain('hạng này cần ít nhất 3 năm');
    expect(short).not.toContain('Đạt điều kiện độ tuổi');
    expect(render({ eligibility, safe_driving_years: 3 })).toContain('Đạt điều kiện độ tuổi');
  });
});

describe('khóa nhận được hồ sơ online', () => {
  const adm = { training_class_code: 'Cm-Dm', license_class: 'D', campus_code: 'TA' };
  it.each([
    [{ license_class: 'Cm-Dm', campus_code: 'TA' }, true],
    [{ license_class: 'D', campus_code: 'ta' }, true],
    [{ license_class: 'B', campus_code: 'TA' }, false],
    [{ license_class: 'Cm-Dm', campus_code: 'BL' }, false],
    [{ license_class: 'Cm-Dm', campus_code: null }, false],
  ])('%o → %s', (course, fits) => expect(courseFitsAdmission(course, adm)).toBe(fits));
});
