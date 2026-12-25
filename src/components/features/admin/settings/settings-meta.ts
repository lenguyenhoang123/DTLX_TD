import { type SettingKey } from '@/api/models';
import type { IfMatchState } from '@/lib/if-match';

export const panel = 'rounded-lg border bg-card p-4 sm:p-5';

export const LICENSE_CLASSES = ['B', 'B1', 'C', 'C1', 'CE', 'D', 'D1', 'D2', 'DE', 'E', 'F'];

export type JsonMap = Record<string, unknown>;

// Partial: một số key tồn tại trong registry nhưng không hiển thị
// trên UI (vd instructor.code — đã bỏ, mã GV nội bộ nay tự sinh
// GV-{năm}-{STT} như HV bên học viên).
export const KEY_META: Partial<Record<SettingKey, { title: string; description: string }>> = {
  'center.info': {
    title: 'Thông tin trung tâm',
    description: 'Tên, địa chỉ, liên hệ và giấy phép hoạt động hiển thị trên biểu mẫu.',
  },
  'training.programs': {
    title: 'Định mức chương trình đào tạo',
    description:
      'Giờ học, quãng đường, thời lượng và điều kiện đạt theo từng hạng — tự động áp dụng cố định vào khóa học tại thời điểm mở khóa.',
  },
  'fees.schedule': {
    title: 'Biểu phí',
    description: 'Lệ phí sát hạch, thi lại và biểu phí phiếu nộp hồ sơ theo hạng.',
  },
  'spending.limits': {
    title: 'Hạn mức duyệt chi',
    description: 'Khoản chi từ mức nào thì phải trình cấp nào duyệt.',
  },
  'calendar.holidays': {
    title: 'Ngày nghỉ lễ',
    description: 'Dùng để tính hạn theo ngày làm việc, ví dụ hạn gửi Báo cáo 1.',
  },
  'alerts.config': {
    title: 'Ngưỡng cảnh báo',
    description: 'Số ngày cảnh báo giấy tờ xe/chứng chỉ GV, chu kỳ khám SK, ngưỡng tiền mặt.',
  },
  'quota.config': {
    title: 'Hệ số lưu lượng',
    description:
      'Số học viên tối đa trên mỗi giáo viên thực hành theo hạng, lưu lượng Sở cấp phép và năng lực cơ sở vật chất.',
  },
  'exam.config': {
    title: 'Cấu hình sát hạch',
    description:
      'Điểm tối đa và điểm đạt từng phần thi theo hạng, gồm điểm lý thuyết áp dụng từ 01/3/2027.',
  },
  'documents.rules': {
    title: 'Quy tắc hồ sơ giấy tờ',
    description:
      'Danh mục giấy tờ bắt buộc và các loại giấy tờ bắt buộc phải có tệp đính kèm điện tử.',
  },
  'quality.targets': {
    title: 'Chỉ tiêu chất lượng',
    description:
      'Mục tiêu tỷ lệ sát hạch đạt lần đầu và ngưỡng điểm đánh giá mức độ hài lòng của học viên.',
  },
  'ekyc.roadmap': {
    title: 'Mốc định danh điện tử',
    description:
      'Thời hạn áp dụng xác thực định danh điện tử bắt buộc và văn bản pháp lý căn cứ.',
  },
  'org.model': {
    title: 'Mô hình tổ chức',
    description:
      'Trung tâm độc lập (12 vai trò) hoặc trung tâm trực thuộc trường (19 vai trò). Chuyển đổi bị chặn khi hệ thống đã có dữ liệu nghiệp vụ.',
  },
  'legal.faq': {
    title: 'FAQ pháp lý',
    description:
      'Nội dung hỏi đáp pháp lý tham khảo hiển thị trên trang Quy định — 7 nhóm chủ đề cố định, mục "đã xác nhận" do quản trị viên đánh dấu.',
  },
};

export function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

// ---------- training.programs per-campus shape ----------

/** A top-level entry is a campus group when at least one of its
 * fields is a nested object (flat entries are all-scalar programs). */
export function isProgramGroupEntry(v: unknown): v is JsonMap {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return Object.values(v as JsonMap).some((x) => x !== null && typeof x === 'object');
}

export interface ProgramSettingEntry {
  /** '' = flat/default layer (applies to every campus). */
  campus: string;
  cls: string;
  prog: JsonMap;
}

/** Flatten `{cls: prog, CAMPUS: {cls: prog}}` into per-row entries. */
export function flattenProgramEntries(value: JsonMap): ProgramSettingEntry[] {
  const out: ProgramSettingEntry[] = [];
  for (const [key, val] of Object.entries(value)) {
    if (isProgramGroupEntry(val)) {
      for (const [cls, prog] of Object.entries(val)) {
        out.push({ campus: key.toUpperCase(), cls, prog: (prog ?? {}) as JsonMap });
      }
    } else {
      out.push({ campus: '', cls: key, prog: (val ?? {}) as JsonMap });
    }
  }
  return out;
}

/** All license-class keys configured anywhere in training.programs. */
export function programSettingKeys(value: JsonMap): string[] {
  return [...new Set(flattenProgramEntries(value).map((e) => e.cls))].sort();
}

// ---------- Per-key typed editors ----------

export interface FormProps {
  /** Khoá chống lưu đè của mục đang sửa, cho form tự gọi API ngoài onSave. */
  ifMatch?: IfMatchState;
  initial: JsonMap;
  onSave: (value: JsonMap) => void;
  pending: boolean;
  canManage: boolean;
}

export function stripEmpty(v: JsonMap): JsonMap {
  return Object.fromEntries(
    Object.entries(v).filter(([, x]) => x !== '' && x !== null && x !== undefined),
  );
}

export const SETTING_TAB_BY_KEY: Partial<Record<SettingKey, 'center' | 'training' | 'exam' | 'finance'>> = {
  'center.info': 'center',
  'ekyc.roadmap': 'center',
  'org.model': 'center',
  'training.programs': 'training',
  'documents.rules': 'training',
  'quota.config': 'training',
  'exam.config': 'exam',
  'quality.targets': 'exam',
  'alerts.config': 'exam',
  'calendar.holidays': 'exam',
  'fees.schedule': 'finance',
  'spending.limits': 'finance',
  'legal.faq': 'center',
};
