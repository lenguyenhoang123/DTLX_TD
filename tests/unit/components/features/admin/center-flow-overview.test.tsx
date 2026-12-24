import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CenterFlowOverview } from '@/components/features/admin/dashboard/CenterFlowOverview';
import type { OverviewTask } from '@/components/features/admin/dashboard/overview-tasks';

const flow = {
  vehicles_rented: 3,
  vehicles_owned: 2,
  vehicles_permit_expired: 1,
  vehicles_permit_expiring: 2,
  expiry_warn_days: 45,
  instructors_official: 2,
  instructors_part_time: 1,
  instructors_contract: 2,
  flow_value: 15,
  allowed: 20,
  by_class: [{ license_class: 'B', instructors: 3, flow_value: 15 }],
  by_investor: [{ investor_id: '1', full_name: 'Đối tác mẫu', points_value: 3 }],
};

const tasks: OverviewTask[] = [
  ...Array.from({ length: 9 }, (_, n): OverviewTask => ({
    key: String(n), title: `Xe mẫu ${n}`, sub: 'Sắp hết hạn', level: 'warn', page: 'vehicles',
  })),
  { key: 'expired', title: 'Giấy phép đã hết hạn', sub: '', level: 'bad', page: 'alerts' },
];

function renderOverview(inTraining: number, canAllocation = true) {
  return renderToStaticMarkup(
    <StaticRouter location="/overview">
      <CenterFlowOverview path={(page) => '/' + page} vehiclesTotal={5} instructorsActive={5}
        flow={{ ...flow, in_training: inTraining }} tasks={tasks} canAllocation={canAllocation} />
    </StaticRouter>,
  );
}

describe('Tổng quan trung tâm theo YC-31', () => {
  it('hiện đủ năm chỉ số, việc cần xử lý và hai phần lưu lượng', () => {
    const html = renderOverview(19);
    expect([...html.matchAll(/class="ops-metric-label">(.*?)<\/p>/g)].map(([, label]) => label)).toEqual([
      'Xe tập lái', 'Xe hết hạn giấy phép', 'Giáo viên đang dạy',
      'Lưu lượng theo giáo viên', 'Đang đào tạo / được phép',
    ]);
    expect(html).toContain('3 hợp đồng · 2 chính chủ');
    expect(html).toContain('style="color:var(--bad)">1</span>');
    expect(html).toContain('style="color:var(--warn)">2 xe hết hạn trong 45 ngày');
    expect(html).toContain('2 biên chế · 1 thỉnh giảng · 2 hợp đồng');
    expect(html).toContain('Chỉ tính xe còn hạn giấy phép');
    expect(html).toContain('19<span');
    expect(html).toContain(' / 20</span>');
    expect(html).toContain('style="color:var(--ok)">Được phép mở khoá');
    expect(html).toContain('Việc cần xử lý (10)');
    expect(html).toContain('Gấp');
    expect(html).toContain('Chú ý');
    expect(html.match(/>Mở<\/a>/g)).toHaveLength(9);
    expect(html.indexOf('Giấy phép đã hết hạn')).toBeLessThan(html.indexOf('Xe mẫu 0'));
    expect(html).toContain('href="/vehicles"');
    expect(html).toContain('Lưu lượng theo hạng');
    expect(html).toContain('Theo nhà đầu tư');
    expect(html).toContain('Đối tác mẫu');
    expect(html).toContain('width:20%');
    expect(html).toMatch(/href="\/allocation"[^>]*>Phân bổ lưu lượng khoá mới/);
    expect(html).not.toContain('Thiết lập và nhập liệu');
  });

  it.each([20, 21])('hiện Vượt lưu lượng khi đang đào tạo %i trên mức 20', (inTraining) => {
    const html = renderOverview(inTraining, false);
    expect(html).toContain('style="color:var(--bad)">Vượt lưu lượng');
    expect(html).not.toContain('Được phép mở khoá');
    expect(html).not.toContain('Phân bổ lưu lượng khoá mới');
  });

  it('hiện trạng thái thiếu dữ liệu khi chưa có lưu lượng', () => {
    const html = renderToStaticMarkup(<CenterFlowOverview path={(page) => page} canAllocation={false} />);
    expect(html).toContain('Chưa có dữ liệu');
    expect(html).not.toContain('0 hợp đồng');
    expect(html).not.toContain('Vượt lưu lượng');
    expect(html).not.toContain('Được phép mở khoá');
  });
});
