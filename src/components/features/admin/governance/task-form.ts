import type { CreateTaskBody, ListOrgUnits200DataItem, ListTasks200DataItem, UpdateTaskBody } from '@/api/models';
import { addDays } from '../scheduling/schedule-meta';
import { vnToday } from '../vehicles/vehicle-meta';
import { centerAreas } from './school-org-reference';

type Task = ListTasks200DataItem;

export type TaskForm = {
  content: string;
  assignee_user_id: string;
  org_unit_id: string;
  resolution_id: string;
  due_date: string;
  status: string;
};

/** Bộ phận nhận việc: năm bộ phận của Trung tâm; chưa lập cơ cấu này thì mọi đơn vị. */
export function receiverOptions(units: ListOrgUnits200DataItem[]): { id: string; label: string }[] {
  const areas = centerAreas(units).flatMap(({ title, unit }) => (unit ? [{ id: unit.id, label: title }] : []));
  return areas.length ? areas : units.filter((u) => u.is_active).map((u) => ({ id: u.id, label: u.name }));
}

export const taskForm = (editing: Task | null, defaultUnitId = ''): TaskForm => ({
  content: editing?.content || editing?.title || '',
  assignee_user_id: editing?.assignee_user_id ?? '',
  org_unit_id: editing ? (editing.org_unit_id ?? '') : defaultUnitId,
  resolution_id: editing?.resolution_id ?? '',
  due_date: editing ? (editing.due_date?.slice(0, 10) ?? '') : addDays(vnToday(), 7),
  status: editing?.status ?? 'ASSIGNED',
});

const titleOf = (content: string) => Array.from(content.trim()).slice(0, 300).join('');

export const createTaskBody = (f: TaskForm): CreateTaskBody => ({
  content: f.content.trim(),
  org_unit_id: f.org_unit_id || null,
  assignee_user_id: f.assignee_user_id || null,
  resolution_id: f.resolution_id || null,
  due_date: f.due_date || null,
});

export function updateTaskBody(f: TaskForm, current: Task): UpdateTaskBody {
  const before = current.content || current.title;
  const ownTitle = !!current.content && current.title !== titleOf(current.content);
  return {
    content: f.content.trim(),
    ...(f.content.trim() !== before.trim() && !ownTitle ? { title: titleOf(f.content) } : {}),
    assignee_user_id: f.assignee_user_id || null,
    org_unit_id: f.org_unit_id || null,
    due_date: f.due_date || null,
    ...(f.status === 'CANCELLED' ? { status: 'CANCELLED' } : {}),
  };
}
