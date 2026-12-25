import { parseParts, partLabel } from '@/components/features/admin/examination/exam-meta';

/** Nội dung thi viết bằng chữ, cùng nhãn với trang Sát hạch. */
export const fmtExamParts = (raw?: string | null): string => parseParts(raw ?? '').map(partLabel).join(', ');

export const fmtPct = (v?: number | null) => (v == null ? '—' : `${(v * 100).toFixed(1)}%`);

export const fmtPctRaw = (v?: number | null) => (v == null ? '—' : `${v.toFixed(1)}%`);
