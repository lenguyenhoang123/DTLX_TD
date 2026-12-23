import { describe, expect, it } from 'vitest';
import {
  auditApiParams,
  auditFiltersFromSearch,
  auditFilterCount,
  auditSearchString,
} from './audit-filters';

describe('audit-filters', () => {
  const search =
    '?from=2026-12-01&to=2026-12-31&actor_id=u1&role=DIRECTOR&entity_type=students&action=UPDATE&important=true&reviewed=false&source=manual&page=2&search=Nguy%E1%BB%85n';

  it('đọc bộ lọc từ URL, bỏ tham số rỗng', () => {
    expect(auditFiltersFromSearch(search)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
      actor_id: 'u1',
      role: 'DIRECTOR',
      entity_type: 'students',
      action: 'UPDATE',
      important: 'true',
      reviewed: 'false',
      source: 'manual',
    });
    expect(auditFiltersFromSearch('?important=&from=')).toEqual({});
    expect(auditFilterCount(auditFiltersFromSearch(search))).toBe(9);
  });

  it('ghi lại URL ổn định theo đúng thứ tự khoá', () => {
    const filters = auditFiltersFromSearch(search);
    expect(auditSearchString(filters, { search: 'Nguyễn', page: 2 })).toBe(
      'entity_type=students&action=UPDATE&actor_id=u1&role=DIRECTOR&source=manual&important=true&reviewed=false&from=2026-12-01&to=2026-12-31&search=Nguy%E1%BB%85n&page=2',
    );
    expect(auditSearchString({}, { page: 1 })).toBe('');
  });

  it('chuyển sang tham số API đúng kiểu (bool thật, giữ trang và sắp xếp)', () => {
    expect(
      auditApiParams(auditFiltersFromSearch(search), {
        search: 'Nguyễn',
        page: 2,
        perPage: 50,
        sort: 'created_at',
        order: 'desc',
      }),
    ).toMatchObject({
      page: 2,
      per_page: 50,
      search: 'Nguyễn',
      sort: 'created_at',
      order: 'desc',
      important: true,
      reviewed: false,
      source: 'manual',
      entity_type: 'students',
      action: 'UPDATE',
      actor_id: 'u1',
      role: 'DIRECTOR',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(auditApiParams({ important: 'maybe' }).important).toBeUndefined();
  });
});
