import type { ListOrgUnits200DataItem, UpdateMemberBody } from '@/api/models';

type Unit = ListOrgUnits200DataItem;

/** `version` chụp lúc bắt đầu sửa dòng, để không lưu đè người vừa sửa trước. */
export type PersonnelDraft = { title: string; domain: string; version?: number };
export type PersonnelDrafts = Record<string, PersonnelDraft>;

export type PersonnelChange = { unitId: string; memberId: string; name: string; version?: number; data: UpdateMemberBody };

/** Chỉ những dòng Chức vụ, Phụ trách khác với bản đang lưu. */
export function changedPersonnel(units: Unit[], drafts: PersonnelDrafts): PersonnelChange[] {
  return units.flatMap((unit) =>
    (unit.members ?? []).flatMap((m) => {
      const draft = drafts[m.id];
      if (!draft) return [];
      const title = draft.title.trim();
      const domain = draft.domain.trim();
      if (title === (m.title ?? '') && domain === (m.domain ?? '')) return [];
      return [{
        unitId: unit.id,
        memberId: m.id,
        name: m.user_name || m.title || unit.name,
        version: draft.version,
        data: { user_id: m.user_id, title: title || null, raci: m.raci, domain: domain || null },
      }];
    }),
  );
}
