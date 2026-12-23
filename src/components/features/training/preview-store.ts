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
import { MODULES, type Module } from './modules';

/** Một ô thay đổi trong nhật ký xem thử, cùng cấu trúc nhật ký thật. */
export type AuditChange = { field: string; label: string; old: string; new: string };
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE' | 'LOCK_ALLOCATION' | 'SETTINGS';
export type AuditSource = 'manual' | 'import' | 'api' | 'system';
export type Audit = {
  id: string;
  /** Thời điểm ISO; giữ nguyên khi đổi vai trò. */
  at: string;
  action: AuditAction;
  entity: EntityKey;
  entityId: string;
  entityLabel: string;
  changes: AuditChange[];
  reason?: string;
  source?: AuditSource;
  important?: boolean;
  user?: string;
  role?: string;
  batchId?: string;
  reviewedAt?: string | null;
  canRestore?: boolean;
  /** Bản ghi trước khi xoá — đủ để khôi phục trong bản xem thử. */
  snapshot?: RecordRow;
};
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
  save: (key: EntityKey, row: RecordRow, options?: { reason?: string }) => string | null;
  remove: (key: EntityKey, id: string, options?: { reason?: string }) => string | null;
  restoreAudit: (auditId: string) => string | null;
  reviewAudit: (ids: string[]) => void;
  setSettings: (settings: Settings) => void;
  reset: () => void;
};
export const initialSettings: Settings = {
  allowed: 1000,
  warningDays: 30,
  factors: { B: 5, 'B tự động': 5, C1: 5 },
};

const ROLE_NAMES: Record<string, string> = {
  SYSTEM_ADMIN: 'Quản trị hệ thống',
  OWNER: 'Chủ sở hữu trung tâm',
  DIRECTOR: 'Giám đốc trung tâm',
  TRAINING_DIRECTOR: 'Phó Giám đốc trung tâm',
  DOCUMENT_STAFF: 'Bộ phận hồ sơ',
  ACCOUNTANT: 'Phòng Kế hoạch – Tài chính',
  TEACHER: 'Giáo viên',
  STUDENT: 'Học viên',
  INVESTOR: 'Đối tác xe hợp đồng',
  PRINCIPAL: 'Hiệu trưởng',
  VICE_PRINCIPAL: 'Phó Hiệu trưởng',
  ACADEMIC_DEPARTMENT: 'Phòng Đào tạo',
  INSPECTION_STAFF: 'Phòng Thanh tra',
};

/** Ô cần lý do khi sửa: định danh, họ tên, ngày, tiến độ, điểm, số tiền. */
const REASON_FIELDS = new Set([
  'identity',
  'name',
  'birth',
  'healthDate',
  'theory',
  'cabin',
  'km',
  'night',
  'auto',
  'score',
  'result',
  'fee',
  'amount',
  'price',
  'capacity',
]);
/** Ô được đánh dấu Quan trọng trong nhật ký xem thử. */
const IMPORTANT_FIELDS = new Set([
  'identity',
  'name',
  'birth',
  'healthDate',
  'fee',
  'amount',
  'price',
  'capacity',
  'status',
  'score',
  'result',
]);

function moduleOf(key: EntityKey): Module | undefined {
  return MODULES.find((m) => m.key === key);
}

function recordName(key: EntityKey, row?: RecordRow): string {
  if (!row) return '';
  const module = moduleOf(key);
  return row.values[module?.labelKey ?? 'name'] || row.values.code || row.values.plate || row.id;
}

function displayValue(records: Records, module: Module | undefined, field: string, value: string): string {
  if (!value) return '—';
  const spec = module?.fields.find((f) => f.key === field);
  if (spec?.relation) {
    const related = MODULES.find((m) => m.key === spec.relation);
    const row = records[spec.relation].find((r) => r.id === value);
    if (row) return row.values[related?.labelKey ?? 'name'] || value;
  }
  if (spec?.type === 'date') return value.split('-').reverse().join('/');
  if (spec?.type === 'number') {
    const number = Number(value);
    if (Number.isFinite(number)) {
      const isMoney = /fee|amount|price|carry/i.test(field);
      return isMoney ? `${number.toLocaleString('vi-VN')} đ` : number.toLocaleString('vi-VN');
    }
  }
  return value;
}

function diffRow(
  records: Records,
  module: Module | undefined,
  before: RecordRow | undefined,
  after: RecordRow,
): AuditChange[] {
  const keys = new Set([...Object.keys(before?.values ?? {}), ...Object.keys(after.values)]);
  const changes: AuditChange[] = [];
  for (const field of keys) {
    const oldValue = before?.values[field] ?? '';
    const newValue = after.values[field] ?? '';
    if (oldValue === newValue) continue;
    changes.push({
      field,
      label: module?.fields.find((f) => f.key === field)?.label ?? field,
      old: displayValue(records, module, field, oldValue),
      new: displayValue(records, module, field, newValue),
    });
  }
  return changes;
}

export function reasonRequiredForChanges(changes: AuditChange[]): boolean {
  return changes.some((change) => REASON_FIELDS.has(change.field));
}

function actor(): { user?: string; role?: string } {
  const { demoRole, demoPerson } = usePreviewStore.getState();
  return {
    user: demoPerson?.name ?? (demoRole ? ROLE_NAMES[demoRole] : 'Người dùng xem thử'),
    role: demoRole ?? undefined,
  };
}

function makeAudit(input: Omit<Audit, 'id' | 'at'> & { id?: string; at?: string }): Audit {
  return {
    id: input.id ?? crypto.randomUUID(),
    at: input.at ?? new Date().toISOString(),
    action: input.action,
    entity: input.entity,
    entityId: input.entityId,
    entityLabel: input.entityLabel,
    changes: input.changes,
    reason: input.reason,
    source: input.source ?? 'manual',
    important: input.important,
    ...actor(),
    batchId: input.batchId,
    reviewedAt: input.reviewedAt ?? null,
    canRestore: input.canRestore,
    snapshot: input.snapshot,
  };
}

/** Đọc cả dòng cũ đã lưu trong trình duyệt lẫn dòng mới. */
export function normalizeAudit(raw: unknown): Audit | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  if (typeof entry.at === 'string' && typeof entry.entity === 'string') return entry as unknown as Audit;
  const legacyAction = entry.action === 'Xoá' ? 'DELETE' : entry.action === 'Thêm' ? 'CREATE' : 'UPDATE';
  return {
    id: String(entry.id ?? crypto.randomUUID()),
    at: String(entry.time ?? new Date().toISOString()),
    action: legacyAction as AuditAction,
    entity: String(entry.module ?? '') as EntityKey,
    entityId: String(entry.record ?? ''),
    entityLabel: '',
    changes: [],
    source: 'manual',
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
  save: (key, row, options) => {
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
    const nextRow = { ...row, values };
    const changes = diffRow(records, module, old, nextRow);
    if (old && reasonRequiredForChanges(changes) && !options?.reason?.trim())
      return 'Vui lòng nhập lý do thay đổi cho ô quan trọng.';
    set((s) => ({
      records: {
        ...s.records,
        [key]: old
          ? s.records[key].map((r) => (r.id === row.id ? nextRow : r))
          : [...s.records[key], nextRow],
      },
      audit: [
        makeAudit({
          action: old ? 'UPDATE' : 'CREATE',
          entity: key,
          entityId: row.id,
          entityLabel: recordName(key, nextRow),
          changes,
          reason: options?.reason?.trim() || undefined,
          important:
            !old || changes.some((change) => IMPORTANT_FIELDS.has(change.field)),
        }),
        ...s.audit,
      ],
    }));
    return null;
  },
  remove: (key, id, options) => {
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
    if (!options?.reason?.trim()) return 'Vui lòng nhập lý do xoá bản ghi.';
    const reason = options.reason.trim();
    const row = records[key].find((r) => r.id === id);
    const module = moduleOf(key);
    set((s) => ({
      records: { ...s.records, [key]: s.records[key].filter((r) => r.id !== id) },
      audit: [
        makeAudit({
          action: 'DELETE',
          entity: key,
          entityId: id,
          entityLabel: recordName(key, row),
          changes: row
            ? Object.entries(row.values).map(([field, value]) => ({
                field,
                label: module?.fields.find((f) => f.key === field)?.label ?? field,
                old: displayValue(records, module, field, value),
                new: '—',
              }))
            : [],
          reason: reason,
          important: true,
          canRestore: true,
          snapshot: row,
        }),
        ...s.audit,
      ],
    }));
    return null;
  },
  restoreAudit: (auditId) => {
    const { audit, records } = get();
    const target = audit.find((a) => a.id === auditId && a.action === 'DELETE' && a.snapshot);
    if (!target?.snapshot) return 'Không tìm thấy bản ghi để khôi phục.';
    if (records[target.entity].some((r) => r.id === target.entityId))
      return 'Bản ghi đã tồn tại.';
    set((s) => ({
      records: {
        ...s.records,
        [target.entity]: [...s.records[target.entity], target.snapshot!],
      },
      audit: [
        makeAudit({
          action: 'RESTORE',
          entity: target.entity,
          entityId: target.entityId,
          entityLabel: target.entityLabel,
          changes: [],
          reason: 'Khôi phục bản ghi đã xoá',
          important: true,
        }),
        ...s.audit.map((a) => (a.id === auditId ? { ...a, canRestore: false } : a)),
      ],
    }));
    return null;
  },
  reviewAudit: (ids) =>
    set((s) => ({
      audit: s.audit.map((a) =>
        ids.includes(a.id) ? { ...a, reviewedAt: new Date().toISOString() } : a,
      ),
    })),
  setSettings: (settings) =>
    set((s) => ({
      settings,
      audit: [
        makeAudit({
          action: 'SETTINGS',
          entity: 'courses',
          entityId: 'settings',
          entityLabel: 'Cấu hình chương trình',
          changes: [],
          important: false,
        }),
        ...s.audit,
      ],
    })),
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
      audit: [
        makeAudit({
          action: 'LOCK_ALLOCATION',
          entity: 'courses',
          entityId: courseId,
          entityLabel: recordName('courses', course),
          changes: [],
          reason: 'Chốt phân bổ lưu lượng',
          important: true,
        }),
        ...s.audit,
      ],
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
        return {
          ...current,
          ...stored,
          records: { ...current.records, ...stored?.records },
          audit: (stored?.audit ?? [])
            .map((entry) => normalizeAudit(entry))
            .filter((entry): entry is Audit => entry !== null),
        };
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
