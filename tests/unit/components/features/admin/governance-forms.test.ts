import { expect, it } from 'vitest';
import { resolutionForm, updateResolutionBody } from '@/components/features/admin/governance/resolution-form';
import { createTaskBody, taskForm, updateTaskBody } from '@/components/features/admin/governance/task-form';
import { reportReceiver, waitItems } from '@/components/features/admin/governance/wait-items';
import type { ListResolutions200DataItem, ListTasks200DataItem } from '@/api/models';

const resolution = { id: 'r1', number: 'NQ-01', issued_date: '2026-12-01', title: 'Tiêu đề riêng', content: 'Nội dung cũ', status: 'IN_PROGRESS' } as ListResolutions200DataItem;

it('sửa nghị quyết: tiêu đề đặt riêng thì giữ, tiêu đề lấy từ nội dung thì đi theo', () => {
  const form = { ...resolutionForm(resolution), content: 'Nội dung mới' };
  expect(updateResolutionBody(form, resolution)).not.toHaveProperty('title');
  expect(updateResolutionBody(form, { ...resolution, title: 'Nội dung cũ' }).title).toBe('Nội dung mới');
});

it('giao việc cho bộ phận không cần người nhận; sửa việc không tự đổi trạng thái', () => {
  const body = createTaskBody({ ...taskForm(null, 'u1'), content: ' Rà soát hồ sơ ' });
  expect(body).toMatchObject({ content: 'Rà soát hồ sơ', org_unit_id: 'u1', assignee_user_id: null });
  const task = { id: 't1', title: 'A', content: 'A', status: 'IN_PROGRESS' } as ListTasks200DataItem;
  expect(updateTaskBody(taskForm(task), task)).not.toHaveProperty('status');
});

it('việc chờ: nghị quyết chưa quá hạn không vào danh sách, việc quá hạn là Gấp', () => {
  expect(reportReceiver(['Sát hạch: Phòng CSGT', 'Đào tạo: Sở Xây dựng tỉnh A'])).toBe('Sở Xây dựng tỉnh A');
  expect(reportReceiver(undefined)).toBe('');
  const items = waitItems({
    resolutions: [
      { id: '1', number: 'NQ-1', title: 'Quá hạn', due_date: '2026-12-01', overdue: true },
      { id: '2', number: 'NQ-2', title: 'Còn hạn', due_date: '2027-12-01', overdue: false },
    ] as never,
    tasks: [{ id: 't1', title: 'Việc A', due_date: '2026-12-01', overdue: true }] as never,
  });
  expect(items.map((i) => [i.level, i.text])).toEqual([
    ['bad', 'Nghị quyết quá hạn: Quá hạn'],
    ['bad', 'Việc A · 01/12/2026 (quá hạn)'],
  ]);
});
