import { customInstance } from '@/api/mutator/custom-instance';

export type ExportBundleMode = 'xlsx' | 'zip';

function saveDownloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function todayCompact(): string {
  const now = new Date();
  const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const t = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
  return `${d}_${t}`;
}

export async function downloadStudentsExcel(
  params?: {
    search?: string;
    cccd_number?: string;
    cccd_last4?: string;
    alert?: string;
    has_violations?: boolean;
    course_id?: string;
  },
  bundle: ExportBundleMode = 'xlsx',
): Promise<void> {
  const blob = await customInstance<Blob>({
    url: '/api/v1/students/export',
    method: 'GET',
    params: { ...params, bundle },
    responseType: 'blob',
  });
  const filename =
    bundle === 'zip'
      ? `ho_so_hoc_vien_kem_anh_${todayCompact()}.zip`
      : `danh_sach_hoc_vien_${todayCompact()}.xlsx`;
  saveDownloadBlob(blob, filename);
}

export async function downloadEnrollmentsExcel(
  params?: {
    search?: string;
    course_id?: string;
    investor_id?: string;
    instructor_id?: string;
    workflow_step?: number | string;
  },
  courseCode?: string,
  bundle: ExportBundleMode = 'xlsx',
): Promise<void> {
  const blob = await customInstance<Blob>({
    url: '/api/v1/enrollments/export',
    method: 'GET',
    params: { ...params, bundle },
    responseType: 'blob',
  });
  const safeCourse = courseCode ? courseCode.trim().replace(/[^a-zA-Z0-9._-]+/g, '_') : '';
  const stem = safeCourse ? `danh_sach_hoc_vien_${safeCourse}` : 'danh_sach_ghi_danh';
  const filename =
    bundle === 'zip'
      ? `${stem}_kem_anh_${todayCompact()}.zip`
      : `${stem}_${todayCompact()}.xlsx`;
  saveDownloadBlob(blob, filename);
}

export async function downloadOnlineAdmissionsExcel(
  params?: {
    search?: string;
    status?: string;
    campus_code?: string;
    training_class_code?: string;
    course_id?: string;
    overdue?: boolean;
  },
  bundle: ExportBundleMode = 'xlsx',
): Promise<void> {
  const blob = await customInstance<Blob>({
    url: '/api/v1/admissions/export',
    method: 'GET',
    params: { ...params, bundle },
    responseType: 'blob',
  });
  const filename =
    bundle === 'zip'
      ? `ho_so_tuyen_sinh_kem_anh_${todayCompact()}.zip`
      : `danh_sach_tuyen_sinh_${todayCompact()}.xlsx`;
  saveDownloadBlob(blob, filename);
}
