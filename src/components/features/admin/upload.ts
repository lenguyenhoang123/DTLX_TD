/**
 * Client-side mirror of `internal/shared/upload.go` — the server
 * re-validates everything; these checks only short-circuit obvious
 * rejects before the multipart upload starts.
 */
export const DOC_TYPE_RE = /^[a-zA-Z0-9_-]{1,50}$/;

/** Giới hạn giấy tờ/ảnh hồ sơ: 10 MB (ảnh tính trên tệp gốc, trước khi nén). */
export const MAX_DOC_SIZE = 10 * 1024 * 1024;
/** Ảnh cũng nhận tối đa 10 MB trước khi nén (giữ tên cũ cho nơi đang dùng). */
export const MAX_UPLOAD_SIZE = MAX_DOC_SIZE;
/** Kho Giáo án – tài liệu vẫn giữ 100 MB như phía máy chủ. */
export const MAX_LIBRARY_SIZE = 100 * 1024 * 1024;

export const MAX_DOC_SIZE_MB = MAX_DOC_SIZE / (1024 * 1024);
export const MAX_LIBRARY_SIZE_MB = MAX_LIBRARY_SIZE / (1024 * 1024);

/** Cạnh dài tối đa của ảnh sau khi thu nhỏ trước khi gửi. */
export const IMAGE_MAX_DIM = 1600;
/** Chất lượng JPEG khi xuất ảnh đã thu nhỏ. */
export const JPEG_EXPORT_QUALITY = 0.8;

export const ALLOWED_DOC_EXT = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
];

const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);

function fileExt(name: string): string {
  return name.split('.').pop()?.toLowerCase() ?? '';
}

/** Nhãn dung lượng hiển thị (10 MB, 100 MB) từ giới hạn tính bằng byte. */
export function formatMbLabel(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export function validateUploadFile(
  fileName: string,
  size: number,
  limit: number = MAX_DOC_SIZE,
): string | null {
  if (!size || size <= 0) return 'File rỗng.';
  const ext = fileExt(fileName);
  if (!ALLOWED_DOC_EXT.includes(ext))
    return `Định dạng không được hỗ trợ (chỉ: ${ALLOWED_DOC_EXT.join(', ')}).`;
  if (size > limit) {
    return `Tệp vượt quá giới hạn ${formatMbLabel(limit)}.`;
  }
  return null;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

async function loadImage(file: File): Promise<DecodedImage | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      // from-image: giữ đúng chiều xoay EXIF trước khi vẽ lên khung.
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Trình duyệt không giải mã được qua bitmap → thử thẻ img bên dưới.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('decode'));
      img.src = url;
    });
    // Trình duyệt hiện đại tự áp chiều xoay EXIF khi vẽ ảnh;
    // naturalWidth/naturalHeight đã là chiều sau khi xoay.
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Luôn thu nhỏ ảnh JPG/PNG/WebP trước khi gửi: cạnh dài tối đa 1600 px,
 * xuất JPEG chất lượng 0.8, nền trắng cho ảnh trong suốt, giữ đúng chiều
 * xoay EXIF. Nếu bản nén không nhỏ hơn mà ảnh gốc đã ≤ 1600 px thì giữ
 * tệp gốc. Tệp không phải ảnh trả về nguyên vẹn.
 */
export async function prepareDocumentFile(file: File): Promise<File | null> {
  if (!IMAGE_EXT.has(fileExt(file.name))) return file;
  const decoded = await loadImage(file);
  if (!decoded) return null;
  try {
    const longSide = Math.max(decoded.width, decoded.height);
    const scale = longSide > IMAGE_MAX_DIM ? IMAGE_MAX_DIM / longSide : 1;
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // JPEG không có kênh trong suốt: tô nền trắng thay vì nền đen.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(decoded.source, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_EXPORT_QUALITY),
    );
    if (!blob) return null;
    if (blob.size >= file.size && longSide <= IMAGE_MAX_DIM) return file;
    const base = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
  } finally {
    if (typeof ImageBitmap !== 'undefined' && decoded.source instanceof ImageBitmap) {
      decoded.source.close();
    }
  }
}

export type PreparedDocument = { ok: true; file: File } | { ok: false; error: string };

/**
 * Kiểm tra giới hạn rồi thu nhỏ ảnh (nếu là ảnh) trong một lần gọi dùng
 * chung cho mọi màn tải giấy tờ. `limit` mặc định 10 MB; kho Giáo án –
 * tài liệu truyền MAX_LIBRARY_SIZE (100 MB).
 */
export async function validateAndPrepareDocumentFile(
  file: File,
  limit: number = MAX_DOC_SIZE,
): Promise<PreparedDocument> {
  const invalid = validateUploadFile(file.name, file.size, limit);
  if (invalid) return { ok: false, error: invalid };
  const prepared = await prepareDocumentFile(file);
  if (!prepared) {
    return { ok: false, error: 'Không đọc được tệp — vui lòng chọn lại.' };
  }
  if (prepared.size > limit) {
    return { ok: false, error: `Tệp vượt quá giới hạn ${formatMbLabel(limit)}.` };
  }
  return { ok: true, file: prepared };
}
