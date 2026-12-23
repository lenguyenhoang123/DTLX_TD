import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { DocEntry } from '@/api/models';
import {
  DocumentsPanel,
  INSTRUCTOR_DOC_SLOTS,
  VEHICLE_DOC_SLOTS,
  type DocumentSlotDef,
} from '@/components/features/admin/DocumentsPanel';

const entry = (title: string): DocEntry => ({
  title,
  file_key: 'k-1',
  file_size: 2048,
  uploaded_at: '2026-12-01T08:00:00Z',
  uploaded_by: 'u-1',
  has_paper: false,
});

function render(slots: readonly DocumentSlotDef[], documents: Record<string, DocEntry> = {}) {
  return renderToStaticMarkup(
    <DocumentsPanel
      documents={documents}
      slots={slots}
      canUpload
      canDownload
      uploading={false}
      downloading={null}
      onUpload={() => undefined}
      onDownload={() => undefined}
    />,
  );
}

describe('DocumentsPanel — ô giấy tờ cố định', () => {
  it('xe hiện đủ 5 ô giấy tờ với trạng thái chưa có ảnh', () => {
    expect(VEHICLE_DOC_SLOTS).toHaveLength(5);
    const html = render(VEHICLE_DOC_SLOTS);
    for (const slot of VEHICLE_DOC_SLOTS) {
      expect(html).toContain(slot.label);
    }
    expect(html.match(/Chưa có ảnh/g)).toHaveLength(5);
    expect(html.match(/Tải ảnh\/tệp/g)).toHaveLength(5);
    expect(html.match(/Chụp trực tiếp/g)).toHaveLength(5);
  });

  it('giáo viên hiện đủ 5 ô giấy tờ', () => {
    expect(INSTRUCTOR_DOC_SLOTS).toHaveLength(5);
    const html = render(INSTRUCTOR_DOC_SLOTS);
    for (const slot of INSTRUCTOR_DOC_SLOTS) {
      expect(html).toContain(slot.label);
    }
    expect(html.match(/Chưa có ảnh/g)).toHaveLength(5);
  });

  it('giấy tờ cũ có mã lạ vẫn hiện và xem được ở nhóm Giấy tờ khác', () => {
    const html = render(VEHICLE_DOC_SLOTS, {
      dang_ky_xe: entry('Giấy đăng ký xe'),
      ma_giay_to_cu: entry('Sổ đăng kiểm cũ'),
    });
    expect(html).toContain('Giấy tờ khác');
    expect(html).toContain('Sổ đăng kiểm cũ');
    expect(html.match(/Đã có ảnh/g)).toHaveLength(2);
    expect(html.match(/>Xem</g)).toHaveLength(2);
  });
});
