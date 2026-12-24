import type { ListResolutions200DataItem, CreateResolutionBody, UpdateResolutionBody } from '@/api/models';
import { vnToday } from '../vehicles/vehicle-meta';

type Resolution = ListResolutions200DataItem;

export type ResolutionForm = {
  number: string;
  issued_date: string;
  content: string;
  org_unit_id: string;
  owner_user_id: string;
  due_date: string;
  status: string;
  result: string;
};

export const resolutionForm = (editing: Resolution | null, defaultUnitId = ''): ResolutionForm => ({
  number: editing?.number ?? '',
  issued_date: editing?.issued_date.slice(0, 10) ?? vnToday(),
  content: editing?.content || editing?.title || '',
  org_unit_id: editing ? (editing.org_unit_id ?? '') : defaultUnitId,
  owner_user_id: editing?.owner_user_id ?? '',
  due_date: editing?.due_date?.slice(0, 10) ?? '',
  status: editing?.status ?? 'IN_PROGRESS',
  result: editing?.result ?? '',
});

/** Máy chủ lấy 300 ký tự đầu của nội dung làm tiêu đề khi không gửi tiêu đề. */
const titleOf = (content: string) => Array.from(content.trim()).slice(0, 300).join('');

export const createResolutionBody = (f: ResolutionForm): CreateResolutionBody => ({
  number: f.number.trim(),
  issued_date: f.issued_date,
  content: f.content.trim(),
  org_unit_id: f.org_unit_id || null,
  owner_user_id: f.owner_user_id || null,
  due_date: f.due_date || null,
  status: f.status,
  result: f.result.trim() || null,
});

export function updateResolutionBody(f: ResolutionForm, current: Resolution): UpdateResolutionBody {
  const before = current.content || current.title;
  const ownTitle = !!current.content && current.title !== titleOf(current.content);
  return {
    number: f.number.trim(),
    issued_date: f.issued_date,
    content: f.content.trim(),
    // Tiêu đề đặt riêng từ trước thì giữ; còn lại đi theo nội dung.
    ...(f.content.trim() !== before.trim() && !ownTitle ? { title: titleOf(f.content) } : {}),
    org_unit_id: f.org_unit_id || null,
    owner_user_id: f.owner_user_id || null,
    due_date: f.due_date || null,
    status: f.status,
    result: f.result.trim(),
  };
}
