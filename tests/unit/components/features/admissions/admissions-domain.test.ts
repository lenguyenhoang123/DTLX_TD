import { describe, expect, it } from 'vitest';
import {
  allowedExistingLicenses,
  existingLicenseHint,
  findApplicationForLookup,
  mapApiCoursesToIntakes,
  parseCccdQrPayload,
  programsForCampus,
  upgradeSafeYears,
  validateAdmissionApplication,
  type AdmissionCampus,
  type AdmissionFormInput,
  type AdmissionProgram,
  type DocSlot,
  type OnlineApplication,
} from '@/components/features/admissions/admissions-domain';
import { adminReturnPath, appRoutes } from '@/configs/app-routes';
import { pageTitle } from '@/lib/seo';

const baseInput: AdmissionFormInput = {
  campus: 'TA',
  licenseClass: 'B',
  intakeCode: 'BK48-TA',
  existingLicense: '',
  existingLicenseDate: '',
  fullName: 'Nguyễn Văn Minh',
  birthDate: '2000-05-15',
  gender: 'Nam',
  cccd: '079200012345',
  cccdIssueDate: '2022-09-10',
  phone: '0912345678',
  email: 'minh@example.com',
  healthCheckDate: '2026-11-20',
  address: 'Phường Long An, tỉnh Tây Ninh',
  referrer: '',
  note: '',
  committed: true,
};

const requiredDocs = new Set<DocSlot>(['anh', 'cccdT', 'cccdS']);

describe('admissions route & domain rules', () => {
  it('registers /tuyen-sinh and /tuyen-sinh/tra-cuu outside admin workspace return paths', () => {
    expect(appRoutes.admissions).toBe('/tuyen-sinh');
    expect(appRoutes.admissionsLookup).toBe('/tuyen-sinh/tra-cuu');
    expect(adminReturnPath('/tuyen-sinh')).toBe(appRoutes.admin);
    expect(pageTitle('/tuyen-sinh')).toContain('Đăng ký tuyển sinh');
    expect(pageTitle('/tuyen-sinh/tra-cuu')).toContain('Tra cứu');
  });

  it('filters existing GPLX choices below the target class and restricts upgrade paths', () => {
    expect(allowedExistingLicenses('B')).toEqual(['', 'A1', 'A']);
    expect(allowedExistingLicenses('C1')).toEqual(['', 'A1', 'A', 'B']);
    expect(allowedExistingLicenses('D')).toEqual(['C', 'D1', 'D2', 'Hạng khác']);
    expect(existingLicenseHint('B')).toContain('Không hiện hạng B, C1');
    expect(upgradeSafeYears('D2', 'D')).toBe(2);
    expect(upgradeSafeYears('C', 'D')).toBe(3);
    expect(upgradeSafeYears('B', 'D')).toBeNull();
  });

  it('parses CCCD QR payload into structured Vietnamese fields', () => {
    const parsed = parseCccdQrPayload(
      '079200012345|025123456|NGUYỄN VĂN MINH|15052000|Nam|740 Đỗ Trình Thoại, Tây Ninh|10092022',
    );
    expect(parsed).toEqual({
      cccd: '079200012345',
      oldCmnd: '025123456',
      fullName: 'Nguyễn Văn Minh',
      birthDate: '2000-05-15',
      gender: 'Nam',
      address: '740 Đỗ Trình Thoại, Tây Ninh',
      issueDate: '2022-09-10',
    });
  });

  it('accepts an empty old ID and optional issue date, including separated dates', () => {
    expect(parseCccdQrPayload('000000000001||NGUYỄN THỊ MẪU|29/02/2000|Nữ|Địa chỉ mẫu|')).toMatchObject({ birthDate: '2000-02-29', gender: 'Nữ', oldCmnd: '', issueDate: '' });
  });
  it.each([
    'https://example.com',
    '123||NGUYỄN VĂN MẪU|01012000|Nam|Địa chỉ mẫu',
    '000000000001||NGUYỄN VĂN MẪU|31022000|Nam|Địa chỉ mẫu',
    '000000000001||NGUYỄN VĂN MẪU|29022001|Nam|Địa chỉ mẫu',
    '000000000001||NGUYỄN VĂN MẪU|01012000|unknown|Địa chỉ mẫu',
    '000000000001|||01012000|Nam|Địa chỉ mẫu',
    '000000000001||NGUYỄN VĂN MẪU|01012000|Nam|Địa chỉ mẫu|31022022',
    '000000000001||NGUYỄN VĂN MẪU|01012000|Nam|Địa chỉ mẫu|01011999',
  ])('rejects invalid QR content instead of filling inaccurate identity fields', (payload) => {
    expect(parseCccdQrPayload(payload)).toBeNull();
  });
  it('validates age, required photos, duplicate CCCD, and safe driving years for upgrades', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    expect(validateAdmissionApplication(baseInput, requiredDocs, [], now)).toBeNull();

    expect(
      validateAdmissionApplication(
        { ...baseInput, birthDate: '2010-06-01' },
        requiredDocs,
        [],
        now,
      ),
    ).toContain('đủ 18 tuổi');

    expect(
      validateAdmissionApplication(baseInput, new Set<DocSlot>(['anh', 'cccdT']), [], now),
    ).toContain('Căn cước – mặt sau');

    expect(
      validateAdmissionApplication(
        {
          ...baseInput,
          birthDate: '1992-05-15',
          licenseClass: 'D',
          existingLicense: 'C',
          existingLicenseDate: '2022-01-10',
        },
        requiredDocs,
        [],
        now,
      ),
    ).toContain('số GPLX đã có');

    expect(
      validateAdmissionApplication(
        {
          ...baseInput,
          birthDate: '1992-05-15',
          licenseClass: 'D',
          existingLicense: 'C',
          existingLicenseNo: '79022123456',
          existingLicenseDate: '2025-01-10',
          existingLicenseExpiryDate: '2030-01-10',
        },
        requiredDocs,
        [],
        now,
      ),
    ).toContain('03 năm');

    expect(
      validateAdmissionApplication(
        {
          ...baseInput,
          birthDate: '1992-05-15',
          licenseClass: 'D',
          existingLicense: 'C',
          existingLicenseNo: '79022123456',
          existingLicenseDate: '2022-01-10',
        },
        requiredDocs,
        [],
        now,
      ),
    ).toContain('ngày hết hạn GPLX đã có');

    expect(
      validateAdmissionApplication(
        {
          ...baseInput,
          birthDate: '1992-05-15',
          licenseClass: 'D',
          existingLicense: 'C',
          existingLicenseNo: '79022123456',
          existingLicenseDate: '2022-01-10',
          existingLicenseExpiryDate: '2027-01-10',
        },
        requiredDocs,
        [],
        now,
      ),
    ).toBeNull();
  });

  it('matches lookup records by code (with or without hyphen) and last 4 CCCD digits', () => {
    const list: OnlineApplication[] = [
      {
        id: 'OL-0006',
        submittedAt: '2026-12-03T08:25:00.000Z',
        fullName: 'Thí sinh online 06',
        birthDate: '1995-06-15',
        gender: 'Nam',
        cccd: '079200067895',
        cccdIssueDate: '',
        phone: '0900000105',
        email: '',
        address: 'Tây Ninh',
        campus: 'BL',
        licenseClass: 'B',
        intakeCode: 'BK47-BL',
        existingLicense: '',
        existingLicenseDate: '',
        healthCheckDate: '',
        referrer: '',
        note: '',
        status: 'Cần bổ sung',
        supplementRequest: 'Chụp lại mặt sau CCCD',
        rejectionReason: '',
        studentCode: '',
        courseName: '',
        docSlots: ['anh', 'cccdT', 'cccdS'],
        history: [],
      },
    ];
    expect(findApplicationForLookup(list, 'ol0006', '7895')?.id).toBe('OL-0006');
    expect(findApplicationForLookup(list, 'OL-0006', '0000')).toBeNull();
  });

  it('filters training class programs independently per campus', () => {
    const programs: AdmissionProgram[] = [
      { id: 'B', label: 'Hạng B', shortLabel: 'B', vehicle: '', duration: '', curriculum: '' },
      { id: 'C1', label: 'Hạng C1', shortLabel: 'C1', vehicle: '', duration: '', curriculum: '' },
      { id: 'D', label: 'Nâng hạng D', shortLabel: 'D', vehicle: '', duration: '', curriculum: '' },
    ];
    const campuses: AdmissionCampus[] = [
      { id: 'TA', shortName: 'Cơ sở 1', name: 'Cơ sở 1', address: '', phone: '', classCodes: ['B', 'C1', 'D'] },
      { id: 'BL', shortName: 'Cơ sở 2', name: 'Cơ sở 2', address: '', phone: '', classCodes: ['B', 'C1'] },
    ];
    expect(programsForCampus('TA', programs, campuses).map((p) => p.id)).toEqual(['B', 'C1', 'D']);
    expect(programsForCampus('BL', programs, campuses).map((p) => p.id)).toEqual(['B', 'C1']);
  });
});

it('không có khóa nào đang tuyển (null) thì trả danh sách rỗng, không làm sập trang đăng nhập', () => {
  expect(mapApiCoursesToIntakes(null)).toEqual([]);
  expect(mapApiCoursesToIntakes(undefined)).toEqual([]);
});
