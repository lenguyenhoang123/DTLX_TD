import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { UserRole } from '@/api/models';
import {
  EMPTY_RECORDS,
  type EntityKey,
  type RecordRow,
  type Records,
  type LicenseClass,
  normalPlate,
  allocate,
  allocationForCourse,
  localDate,
  type AllocationLock,
} from './domain';
import { validateExtended } from './demo-rules';
import { MODULES } from './modules';
export type Audit = { id: string; time: string; action: string; module: string; record: string };
/** Người được chọn cho các vai trò gắn đối tượng (NĐT / GV / học viên)
 * trong bản xem thử — lưu sau khi vào vai trò để shell hiển thị đúng. */
export type DemoPersonRole = 'INVESTOR' | 'TEACHER' | 'STUDENT';
export type DemoPerson = { role: DemoPersonRole; id: string; name: string };
export type Settings = {
  allowed: number;
  warningDays: number;
  factors: Record<LicenseClass, number>;
};
type State = {
  allocations: Record<string, AllocationLock>;
  lockAllocation: (courseId: string) => string | null;
  records: Records;
  audit: Audit[];
  settings: Settings;
  /** HDSD §2.2 — vai trò đã chọn trong bản xem thử (null = chưa chọn
   * → hiện màn chọn vai trò). Riêng với phiên đăng nhập thật. */
  demoRole: UserRole | null;
  setDemoRole: (role: UserRole | null, person?: DemoPerson) => void;
  /** Người được chọn khi vào vai trò Đối tác xe hợp đồng / Giáo viên / Học viên. */
  demoPerson: DemoPerson | null;
  save: (key: EntityKey, row: RecordRow) => string | null;
  remove: (key: EntityKey, id: string) => string | null;
  setSettings: (settings: Settings) => void;
  reset: () => void;
};
export const initialSettings: Settings = {
  allowed: 1000,
  warningDays: 30,
  factors: { B: 5, 'B tự động': 5, C1: 5 },
};
function entry(action: string, key: string, id: string): Audit {
  return {
    id: crypto.randomUUID(),
    time: new Date().toISOString(),
    action,
    module: key,
    record: id,
  };
}
// Isolated demo store — HDSD §2.2 "lưu dữ liệu trong trình duyệt":
// persist localStorage dưới key RIÊNG (không dùng chung key với
// auth, dữ liệu thật, /practice hay cấu hình nghiệp vụ). Bản xem
// thử không gọi API thật; không nhập dữ liệu thật của học viên.
export const usePreviewStore = create<State>()(
  persist(
    (set, get) => ({
  records: EMPTY_RECORDS,
  audit: [],
  settings: initialSettings,
  allocations: {},
  demoRole: null,
  setDemoRole: (demoRole, person) =>
    set({ demoRole, demoPerson: person && person.role === demoRole ? person : null }),
  demoPerson: null,
  save: (key, row) => {
    const { records, settings, allocations } = get();
    const module = MODULES.find((m) => m.key === key);
    if (!module) return 'Không tìm thấy phân hệ.';
    const values = { ...row.values };
    const old = records[key].find((r) => r.id === row.id);
    for (const f of module.fields) {
      const value = (values[f.key] || '').trim();
      values[f.key] = value;
      if (f.required && !value) return 'Vui lòng nhập ' + f.label + '.';
      if (f.relation && value && !records[f.relation].some((r) => r.id === value))
        return f.label + ' không tồn tại.';
      if (f.options && value && !f.options.includes(value)) return f.label + ' không hợp lệ.';
      if (
        f.type === 'number' &&
        value &&
        (!Number.isFinite(Number(value)) || Number(value) < (f.min ?? 0))
      )
        return f.label + ' không hợp lệ.';
    }
    if (key === 'vehicles') values.plate = normalPlate(values.plate);
    const unique =
      key === 'vehicles'
        ? 'plate'
        : key === 'students'
          ? 'identity'
          : module.fields.some((f) => f.key === 'code')
            ? 'code'
            : null;
    if (
      unique &&
      records[key].some(
        (r) => r.id !== row.id && r.values[unique].toLowerCase() === values[unique].toLowerCase(),
      )
    )
      return 'Giá trị định danh đã tồn tại.';
    if (key === 'vehicles' && !values.plate) return 'Biển số không hợp lệ.';
    if (
      key === 'courses' &&
      allocations[row.id] &&
      old &&
      (old.values.capacity !== values.capacity || old.values.hang !== values.hang)
    )
      return 'Khoá đã chốt lưu lượng, không sửa hạng hoặc số học viên.';
    if (
      key === 'courses' &&
      (values.end < values.start || !Number.isInteger(Number(values.capacity)))
    )
      return 'Kiểm tra ngày bế giảng và số học viên.';
    if (key === 'teachers' && values.kind !== 'Lý thuyết' && !values.vehicle)
      return 'Giáo viên thực hành cần có xe đi kèm.';
    if (key === 'students') {
      if (!/^\d{9,12}$/.test(values.identity)) return 'Số căn cước phải có 9–12 chữ số.';
      if (
        values.birth &&
        (!Number.isInteger(Number(values.birth)) || Number(values.birth) > new Date().getFullYear())
      )
        return 'Năm sinh không hợp lệ.';
      const course = records.courses.find((c) => c.id === values.course);
      if (!course) return 'Chưa chọn khoá.';
      const changed =
        !old || old.values.course !== values.course || old.values.investor !== values.investor;
      if (changed) {
        if (!['Sắp khai giảng', 'Đang học'].includes(course.values.status))
          return 'Khoá không còn tiếp nhận hồ sơ.';
        const alloc = allocationForCourse(
          records,
          course,
          allocations,
          localDate(),
          settings.factors,
        ).find((r) => r.id === values.investor);
        const enrolled = records.students.filter(
          (s) => s.id !== row.id && s.values.course === course.id,
        ).length;
        if (
          enrolled >= Number(course.values.capacity) ||
          !alloc ||
          alloc.submitted >= alloc.granted
        )
          return 'Đã hết lưu lượng của khoá hoặc nhà đầu tư.';
      }
      const teacher = records.teachers.find((t) => t.id === values.teacher);
      if (!teacher || teacher.values.status !== 'Đang dạy') return 'Chọn giáo viên đang dạy.';
    }
    const extendedError = validateExtended(records, key, { ...row, values }, localDate());
    if (extendedError) return extendedError;
    set((s) => ({
      records: {
        ...s.records,
        [key]: old
          ? s.records[key].map((r) => (r.id === row.id ? { ...row, values } : r))
          : [...s.records[key], { ...row, values }],
      },
      audit: [entry(old ? 'Cập nhật' : 'Thêm', key, row.id), ...s.audit],
    }));
    return null;
  },
  remove: (key, id) => {
    const { records, allocations } = get();
    if (
      (key === 'courses' && allocations[id]) ||
      (key === 'investors' &&
        Object.values(allocations).some((a) => a.rows.some((r) => r.id === id)))
    )
      return 'Bản ghi thuộc phân bổ đã chốt.';
    if (
      MODULES.some((m) =>
        m.fields.some(
          (f) => f.relation === key && records[m.key].some((r) => r.values[f.key] === id),
        ),
      )
    )
      return 'Bản ghi đang được sử dụng ở phân hệ khác.';
    set((s) => ({
      records: { ...s.records, [key]: s.records[key].filter((r) => r.id !== id) },
      audit: [entry('Xoá', key, id), ...s.audit],
    }));
    return null;
  },
  setSettings: (settings) =>
    set((s) => ({ settings, audit: [entry('Cập nhật', 'settings', 'settings'), ...s.audit] })),
  lockAllocation: (courseId) => {
    const { records, settings, allocations } = get();
    if (allocations[courseId]) return 'Khoá đã chốt phân bổ.';
    const course = records.courses.find((c) => c.id === courseId);
    if (!course) return 'Không tìm thấy khoá học.';
    const rows = allocate(records, course, localDate(), settings.factors);
    const capacity = Number(course.values.capacity);
    if (!Number.isInteger(capacity) || capacity <= 0 || capacity > settings.allowed)
      return 'Kiểm tra lưu lượng được phép và số học viên của khoá.';
    if (!rows.some((r) => r.points > 0))
      return 'Chưa đủ cơ sở để chốt lưu lượng.';
    if (rows.some((r) => r.submitted > r.granted))
      return 'Có nhà đầu tư đã nộp vượt phân bổ; cần xử lý trước khi chốt.';
    set((s) => ({
      allocations: {
        ...s.allocations,
        [courseId]: { courseId, lockedAt: new Date().toISOString(), rows },
      },
      records: {
        ...s.records,
        investors: s.records.investors.map((i) => {
          const r = rows.find((x) => x.id === i.id);
          return r ? { ...i, values: { ...i.values, carry: String(r.nextCarry) } } : i;
        }),
      },
      audit: [entry('Chốt phân bổ', 'allocation', courseId), ...s.audit],
    }));
    return null;
  },
  reset: () =>
    set({
      records: EMPTY_RECORDS,
      audit: [],
      settings: initialSettings,
      allocations: {},
      demoPerson: null,
    }),
    }),
    {
      name: 'dtlx360-demo-v1',
      storage: createJSONStorage(() => localStorage),
      merge: (saved, current) => {
        const stored = saved as Partial<State> | undefined;
        return { ...current, ...stored, records: { ...current.records, ...stored?.records } };
      },
      partialize: (s) => ({
        records: s.records,
        audit: s.audit,
        settings: s.settings,
        allocations: s.allocations,
        demoRole: s.demoRole,
        demoPerson: s.demoPerson,
      }),
    },
  ),
);
