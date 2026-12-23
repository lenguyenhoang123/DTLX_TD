import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ProofPicker } from '@/components/features/admin/finance/payments/ProofPicker';
import { recordWithProof } from '@/components/features/admin/finance/payments/payment-proof';

describe('ProofPicker', () => {
  it('có hai nút Tải ảnh/tệp và Chụp trực tiếp', () => {
    const html = renderToStaticMarkup(<ProofPicker value={null} onChange={() => undefined} />);
    expect(html).toContain('Tải ảnh/tệp');
    expect(html).toContain('Chụp trực tiếp');
    expect(html).not.toContain('Đang nén ảnh');
  });

  it('khoá hai nút khi form đang bận', () => {
    const html = renderToStaticMarkup(
      <ProofPicker value={null} onChange={() => undefined} disabled />,
    );
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });
});

describe('recordWithProof', () => {
  it('tải chứng từ lỗi thì KHÔNG gọi ghi tiền', async () => {
    const record = vi.fn();
    const upload = vi.fn().mockRejectedValue(new Error('mất mạng'));
    await expect(
      recordWithProof(new File(['x'], 'chung-tu.jpg'), upload, record),
    ).rejects.toThrow('mất mạng');
    expect(upload).toHaveBeenCalledTimes(1);
    expect(record).not.toHaveBeenCalled();
  });

  it('tải không trả mã tệp cũng không ghi tiền', async () => {
    const record = vi.fn();
    await expect(
      recordWithProof(new File(['x'], 'chung-tu.jpg'), async () => undefined, record),
    ).rejects.toThrow('Không nhận được mã tệp chứng từ.');
    expect(record).not.toHaveBeenCalled();
  });

  it('tải xong mới ghi tiền kèm proof_key', async () => {
    const record = vi.fn().mockResolvedValue(undefined);
    await recordWithProof(
      new File(['x'], 'chung-tu.jpg'),
      async () => 'submission/abc/chung-tu.jpg',
      record,
    );
    expect(record).toHaveBeenCalledWith('submission/abc/chung-tu.jpg');
  });

  it('không có chứng từ thì ghi tiền luôn', async () => {
    const record = vi.fn().mockResolvedValue(undefined);
    const upload = vi.fn();
    await recordWithProof(undefined, upload, record);
    expect(upload).not.toHaveBeenCalled();
    expect(record).toHaveBeenCalledWith(undefined);
  });
});
