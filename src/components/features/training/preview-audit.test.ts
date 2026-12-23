import { beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_RECORDS } from './domain';
import { normalizeAudit, reasonRequiredForChanges, usePreviewStore } from './preview-store';

const course = (overrides: Record<string, string> = {}) => ({
  id: 'c1',
  values: {
    code: 'K1',
    name: 'Khoá 1',
    hang: 'B',
    capacity: '20',
    start: '2026-01-01',
    end: '2026-06-01',
    status: 'Đang học',
    ...overrides,
  },
});

beforeEach(() => {
  usePreviewStore.setState({
    records: JSON.parse(JSON.stringify(EMPTY_RECORDS)),
    audit: [],
    allocations: {},
    demoRole: 'DOCUMENT_STAFF',
    demoPerson: null,
  });
});

describe('bản xem thử ghi nhật ký', () => {
  it('thêm/sửa ghi đúng cấu trúc và giữ nguyên khi đổi vai trò', () => {
    const store = usePreviewStore.getState();
    expect(store.save('courses', course())).toBeNull();
    const created = usePreviewStore.getState().audit[0];
    expect(created.action).toBe('CREATE');
    expect(created.user).toBe('Bộ phận hồ sơ');
    expect(created.role).toBe('DOCUMENT_STAFF');

    expect(
      store.save('courses', course({ capacity: '30' }), { reason: 'Tăng chỉ tiêu' }),
    ).toBeNull();
    const updated = usePreviewStore.getState().audit[0];
    expect(updated.action).toBe('UPDATE');
    expect(updated.changes[0]).toMatchObject({ field: 'capacity', old: '20', new: '30' });
    expect(updated.reason).toBe('Tăng chỉ tiêu');

    const count = usePreviewStore.getState().audit.length;
    usePreviewStore.getState().setDemoRole('ACADEMIC_DEPARTMENT');
    expect(usePreviewStore.getState().audit).toHaveLength(count);
    expect(usePreviewStore.getState().audit[0].user).toBe('Bộ phận hồ sơ');
  });

  it('ô bắt buộc lý do thì hỏi lý do trước khi lưu', () => {
    const store = usePreviewStore.getState();
    store.save('courses', course());
    expect(store.save('courses', course({ capacity: '25' }))).toContain('lý do');
    expect(
      reasonRequiredForChanges([{ field: 'capacity', label: 'Số học viên', old: '20', new: '25' }]),
    ).toBe(true);
    expect(
      reasonRequiredForChanges([{ field: 'code', label: 'Mã khoá', old: 'K1', new: 'K2' }]),
    ).toBe(false);
  });

  it('xoá mềm rồi khôi phục được từ nhật ký', () => {
    const store = usePreviewStore.getState();
    store.save('courses', course());
    expect(store.remove('courses', 'c1')).toContain('lý do');
    expect(store.remove('courses', 'c1', { reason: 'Tạo nhầm' })).toBeNull();
    expect(usePreviewStore.getState().records.courses).toHaveLength(0);
    const deleted = usePreviewStore.getState().audit[0];
    expect(deleted.action).toBe('DELETE');
    expect(deleted.canRestore).toBe(true);

    expect(usePreviewStore.getState().restoreAudit(deleted.id)).toBeNull();
    expect(usePreviewStore.getState().records.courses).toHaveLength(1);
    expect(usePreviewStore.getState().audit[0].action).toBe('RESTORE');
    expect(usePreviewStore.getState().audit.find((a) => a.id === deleted.id)?.canRestore).toBe(
      false,
    );
  });

  it('đánh dấu đã xem và đọc được dòng nhật ký cũ đã lưu', () => {
    usePreviewStore.getState().save('courses', course());
    const id = usePreviewStore.getState().audit[0].id;
    usePreviewStore.getState().reviewAudit([id]);
    expect(usePreviewStore.getState().audit[0].reviewedAt).toBeTruthy();

    const legacy = normalizeAudit({
      id: 'x1',
      time: '2026-12-01T00:00:00.000Z',
      action: 'Xoá',
      module: 'vehicles',
      record: 'v1',
    });
    expect(legacy).toMatchObject({ id: 'x1', action: 'DELETE', entity: 'vehicles', entityId: 'v1' });
  });
});
