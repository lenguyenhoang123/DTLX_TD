import { describe, expect, it, vi } from 'vitest';
import {
  appendUpgradeLicenseFields,
  getAdmissionFieldErrors,
  isLowResolutionPortrait,
  programById,
  readImageDimensions,
  validateAdmissionApplication,
  type AdmissionFormInput,
  type DocSlot,
} from '@/components/features/admissions/admissions-domain';
import { ApiError } from '@/lib/api-error';

const base: AdmissionFormInput = {
  campus: 'X',
  licenseClass: 'D',
  intakeCode: '',
  existingLicense: 'C',
  existingLicenseNo: '1234567890',
  existingLicenseDate: '2022-01-10',
  existingLicenseExpiryDate: '2030-01-10',
  fullName: 'Thí sinh mẫu',
  birthDate: '1990-05-15',
  gender: 'Nam',
  cccd: '079200012345',
  cccdIssueDate: '',
  phone: '0912345678',
  email: '',
  healthCheckDate: '',
  address: 'Địa chỉ mẫu',
  referrer: '',
  note: '',
  committed: true,
};

const requiredDocs = new Set<DocSlot>(['anh', 'cccdT', 'cccdS']);

describe('thông tin bổ sung khi nâng hạng', () => {
  it('chấp nhận bỏ trống cả ba trường tùy chọn', () => {
    expect(validateAdmissionApplication(base, requiredDocs, [], new Date('2026-12-10'))).toBeNull();
  });

  it('chấp nhận năm lái xe nguyên trong khoảng 0–60 và nơi cấp tối đa 150 ký tự', () => {
    expect(validateAdmissionApplication({
      ...base,
      existingLicenseIssuedPlace: 'x'.repeat(150),
      safeDrivingYears: '0',
      licenseRevoked: false,
    }, requiredDocs, [], new Date('2026-12-10'))).toBeNull();
    expect(validateAdmissionApplication({
      ...base,
      safeDrivingYears: '60',
    }, requiredDocs, [], new Date('2026-12-10'))).toBeNull();
  });

  it('từ chối nơi cấp quá 150 ký tự', () => {
    expect(validateAdmissionApplication({
      ...base,
      existingLicenseIssuedPlace: 'x'.repeat(151),
    }, requiredDocs, [], new Date('2026-12-10'))).toContain('150 ký tự');
  });

  it.each(['1.5', '-1', '61'])('từ chối số năm lái xe không hợp lệ: %s', (years) => {
    expect(validateAdmissionApplication({
      ...base,
      safeDrivingYears: years,
    }, requiredDocs, [], new Date('2026-12-10'))).toContain('số nguyên từ 0 đến 60');
  });
});

describe('dữ liệu thông tin nâng hạng khi gửi hồ sơ', () => {
  it('bỏ qua các trường để trống', () => {
    const data = new FormData();
    appendUpgradeLicenseFields(data, { ...base, existingLicenseIssuedPlace: ' ', safeDrivingYears: '' });
    expect(Array.from(data.entries())).toEqual([]);
  });

  it('gửi nơi cấp đã cắt khoảng trắng, giữ 0 năm và lựa chọn Không', () => {
    const data = new FormData();
    appendUpgradeLicenseFields(data, {
      ...base,
      existingLicenseIssuedPlace: '  Nơi cấp mẫu  ',
      safeDrivingYears: '0',
      licenseRevoked: false,
    });
    expect(Object.fromEntries(data)).toEqual({
      existing_license_issued_place: 'Nơi cấp mẫu',
      safe_driving_years: '0',
      license_revoked: 'false',
    });
  });

  it('gửi lựa chọn Có là true', () => {
    const data = new FormData();
    appendUpgradeLicenseFields(data, { ...base, licenseRevoked: true });
    expect(data.get('license_revoked')).toBe('true');
  });

  it('không gửi các giá trị còn giữ lại khi hạng đã chọn không phải nâng hạng', () => {
    const data = new FormData();
    appendUpgradeLicenseFields(data, {
      ...base,
      existingLicenseIssuedPlace: 'Nơi cấp mẫu',
      safeDrivingYears: '3',
      licenseRevoked: true,
    }, { ...programById(base.licenseClass), isUpgrade: false });
    expect(Array.from(data.entries())).toEqual([]);
  });
});

describe('lỗi máy chủ theo trường của hồ sơ trực tuyến', () => {
  it('giữ nguyên thông báo khi máy chủ trả về bản đồ lỗi', () => {
    const details = {
      existing_license_issued_place: 'Nơi cấp GPLX đã có không được vượt quá 150 ký tự',
      safe_driving_years: 'Số năm lái xe an toàn phải là số nguyên từ 0 đến 60',
    };
    expect(getAdmissionFieldErrors(new ApiError({
      code: 'VALIDATION_FAILED', message: 'Dữ liệu không hợp lệ', details,
    }))).toEqual(details);
  });

  it('chuẩn hóa tên trong danh sách lỗi và bỏ qua mục thiếu trường hoặc câu lỗi', () => {
    expect(getAdmissionFieldErrors(new ApiError({
      code: 'VALIDATION_FAILED',
      message: 'Dữ liệu không hợp lệ',
      details: [
        { field: 'LicenseRevoked', message: 'Tình trạng bị tước GPLX không hợp lệ' },
        { field: 'safe_driving_years' },
        { message: 'Thông báo thiếu tên trường' },
      ],
    }))).toEqual({ license_revoked: 'Tình trạng bị tước GPLX không hợp lệ' });
  });
});

describe('độ phân giải ảnh chân dung', () => {
  it('chỉ cảnh báo khi một chiều nhỏ hơn ngưỡng', () => {
    expect(isLowResolutionPortrait(399, 600)).toBe(true);
    expect(isLowResolutionPortrait(400, 599)).toBe(true);
    expect(isLowResolutionPortrait(400, 600)).toBe(false);
    expect(isLowResolutionPortrait(0, 600)).toBe(false);
  });

  it('trả về kích thước rỗng nếu trình duyệt không đọc được ảnh', async () => {
    class UnreadableImage {
      onerror: (() => void) | null = null;
      set src(_url: string) { this.onerror?.(); }
    }
    vi.stubGlobal('Image', UnreadableImage);
    try {
      await expect(readImageDimensions(new File(['không phải ảnh'], 'portrait.png', { type: 'image/png' })))
        .resolves.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
