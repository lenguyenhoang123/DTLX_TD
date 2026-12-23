import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALLOWED_DOC_EXT,
  DOC_TYPE_RE,
  IMAGE_MAX_DIM,
  MAX_DOC_SIZE,
  MAX_LIBRARY_SIZE,
  MAX_UPLOAD_SIZE,
  prepareDocumentFile,
  validateUploadFile,
} from './upload';

describe('validateUploadFile', () => {
  it('accepts whitelisted extensions up to 10 MB by default', () => {
    expect(MAX_DOC_SIZE).toBe(10 * 1024 * 1024);
    expect(MAX_UPLOAD_SIZE).toBe(MAX_DOC_SIZE);
    for (const ext of ALLOWED_DOC_EXT) {
      expect(validateUploadFile(`scan.${ext}`, 1024)).toBeNull();
    }
    expect(validateUploadFile('doc.PDF', MAX_DOC_SIZE)).toBeNull();
    expect(validateUploadFile('anh.png', MAX_UPLOAD_SIZE)).toBeNull();
  });

  it('rejects empty and >10 MB files', () => {
    expect(validateUploadFile('a.pdf', 0)).toMatch(/rỗng/);
    expect(validateUploadFile('a.pdf', MAX_DOC_SIZE + 1)).toMatch(/10 MB/);
    expect(validateUploadFile('anh.png', MAX_UPLOAD_SIZE + 1)).toMatch(/10 MB/);
  });

  it('keeps the 100 MB cap for the Giáo án – tài liệu library', () => {
    expect(MAX_LIBRARY_SIZE).toBe(100 * 1024 * 1024);
    expect(validateUploadFile('giao-an.pdf', MAX_LIBRARY_SIZE, MAX_LIBRARY_SIZE)).toBeNull();
    expect(validateUploadFile('giao-an.pdf', MAX_LIBRARY_SIZE + 1, MAX_LIBRARY_SIZE)).toMatch(
      /100 MB/,
    );
  });

  it('rejects non-whitelisted extensions', () => {
    expect(validateUploadFile('evil.exe', 100)).toMatch(/không được hỗ trợ/);
    expect(validateUploadFile('archive.zip', 100)).toMatch(/không được hỗ trợ/);
    expect(validateUploadFile('noext', 100)).toMatch(/không được hỗ trợ/);
  });
});

describe('DOC_TYPE_RE', () => {
  it('matches the backend pattern (alnum, underscore, dash, ≤50)', () => {
    expect(DOC_TYPE_RE.test('dang_kiem')).toBe(true);
    expect(DOC_TYPE_RE.test('cert-2024')).toBe(true);
    expect(DOC_TYPE_RE.test('')).toBe(false);
    expect(DOC_TYPE_RE.test('có dấu')).toBe(false);
    expect(DOC_TYPE_RE.test('a'.repeat(51))).toBe(false);
    expect(DOC_TYPE_RE.test('has space')).toBe(false);
    expect(DOC_TYPE_RE.test('weird!char')).toBe(false);
  });
});

function stubImageEnvironment({
  width,
  height,
  blobSize,
}: {
  width: number;
  height: number;
  blobSize: number;
}) {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }),
    toBlob: (cb: (blob: Blob | null) => void) =>
      cb(new Blob([new Uint8Array(blobSize)], { type: 'image/jpeg' })),
  };
  class ImageStub {
    naturalWidth = width;
    naturalHeight = height;
    width = width;
    height = height;
    onload?: () => void;
    onerror?: () => void;
    set src(_value: string) {
      this.onload?.();
    }
  }
  vi.stubGlobal('createImageBitmap', undefined);
  vi.stubGlobal('Image', ImageStub);
  vi.stubGlobal('document', { createElement: () => canvas });
  return canvas;
}

afterEach(() => vi.unstubAllGlobals());

describe('prepareDocumentFile', () => {
  it('thu ảnh lớn về cạnh dài 1600 px và xuất JPEG', async () => {
    const canvas = stubImageEnvironment({ width: 3200, height: 1200, blobSize: 512 });
    const file = new File([new Uint8Array(4096)], 'anh-lon.png', { type: 'image/png' });
    const out = await prepareDocumentFile(file);
    expect(canvas.width).toBe(IMAGE_MAX_DIM);
    expect(canvas.height).toBe(600);
    expect(out?.name).toBe('anh-lon.jpg');
    expect(out?.type).toBe('image/jpeg');
  });

  it('giữ nguyên PDF và tệp không phải ảnh', async () => {
    const pdf = new File([new Uint8Array(16)], 'ho-so.pdf', { type: 'application/pdf' });
    expect(await prepareDocumentFile(pdf)).toBe(pdf);
  });

  it('giữ tệp gốc khi ảnh đã ≤1600 px và bản nén không nhỏ hơn', async () => {
    stubImageEnvironment({ width: 800, height: 600, blobSize: 4096 });
    const file = new File([new Uint8Array(1024)], 'anh-nho.jpg', { type: 'image/jpeg' });
    expect(await prepareDocumentFile(file)).toBe(file);
  });
});
