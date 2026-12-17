import { useEffect, useRef, useState } from 'react';
import { Camera, ImageOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DocEntry } from '@/api/models';
import { fmtDateTime } from './format';
import { prepareDocumentFile } from './upload';

const PHOTO_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);

interface EntityPhotoProps {
  /** documents.photo — DocEntry trong JSONB map (doc_type cố định "photo"). */
  photo?: DocEntry;
  label: string;
  canUpload: boolean;
  uploading: boolean;
  onUpload: (file: File) => void;
  /** Presigned inline-view URL — xin mới mỗi lần mở (TTL 900s, không lưu lại). */
  resolveViewUrl: () => Promise<string | undefined>;
}

/**
 * Khung ảnh đại diện (xe tập lái / giáo viên) — thumbnail render inline
 * qua PresignedView (?view=inline), upload qua documents endpoint với
 * doc_type "photo". Chỉ nhận JPG/PNG/WebP; ảnh >100 MB được nén qua
 * prepareDocumentFile như mọi giấy tờ khác.
 */
export function EntityPhoto({
  photo,
  label,
  canUpload,
  uploading,
  onUpload,
  resolveViewUrl,
}: EntityPhotoProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const resolveRef = useRef(resolveViewUrl);
  resolveRef.current = resolveViewUrl;
  const fileKey = photo?.file_key;

  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (fileKey) {
      resolveRef
        .current()
        .then((u) => alive && setUrl(u ?? null))
        .catch(() => alive && setUrl(null));
    }
    return () => {
      alive = false;
    };
  }, [fileKey]);

  const pick = async (file: File | null) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!PHOTO_EXT.has(ext)) {
      setErr('Chỉ nhận ảnh JPG, PNG hoặc WebP.');
      return;
    }
    const prepared = await prepareDocumentFile(file);
    if (!prepared) {
      setErr('Không đọc được tệp — vui lòng chọn lại.');
      return;
    }
    setErr('');
    onUpload(prepared);
  };

  return (
    <div className="flex items-start gap-4 rounded-lg border bg-card p-4">
      <div className="flex h-36 w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
        {url ? (
          <img src={url} alt={label} className="h-full w-full object-cover" />
        ) : (
          <ImageOff size={22} className="text-muted-foreground" aria-hidden="true" />
        )}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{label}</p>
        {photo ? (
          <p className="text-xs text-muted-foreground">
            Cập nhật {fmtDateTime(photo.uploaded_at)}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Chưa có ảnh — nhận JPG, PNG hoặc WebP.
          </p>
        )}
        {canUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={(e) => {
                void pick(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              <Camera size={14} />
              {uploading ? 'Đang tải…' : photo ? 'Đổi ảnh' : 'Tải ảnh lên'}
            </Button>
          </>
        )}
        {err && (
          <p role="alert" className="text-xs text-destructive">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}
