import { useRef, useState } from 'react';
import { Camera, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ALLOWED_DOC_EXT, validateAndPrepareDocumentFile } from '@/components/features/admin/upload';

/**
 * Ô chọn chứng từ dùng chung cho các form ghi tiền: hai nút riêng để
 * điện thoại vẫn chọn được ảnh có sẵn, ảnh được nén và chặn quá 10 MB
 * trước khi gửi. `onBusy` báo cho form cha khoá nút gửi trong lúc nén.
 */
export function ProofPicker({
  value,
  onChange,
  onBusy,
  disabled,
}: {
  value: File | null;
  onChange: (file: File | null) => void;
  onBusy?: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const accept = ALLOWED_DOC_EXT.map((ext) => `.${ext}`).join(',');
  const pick = async (f: File | null) => {
    if (!f) return;
    setPreparing(true);
    onBusy?.(true);
    try {
      // Nén ảnh (cạnh dài 1600 px) và chặn tệp quá 10 MB trước khi gửi.
      const result = await validateAndPrepareDocumentFile(f);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      onChange(result.file);
    } finally {
      setPreparing(false);
      onBusy?.(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Hai ô riêng: gộp và đặt capture thì nhiều điện thoại chỉ mở camera. */}
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || preparing}
        onClick={() => fileRef.current?.click()}
      >
        <Upload size={14} /> Tải ảnh/tệp
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || preparing}
        onClick={() => cameraRef.current?.click()}
      >
        <Camera size={14} /> Chụp trực tiếp
      </Button>
      {preparing && <span className="text-xs text-muted-foreground">Đang nén ảnh…</span>}
      {value && !preparing && (
        <span className="flex items-center gap-2 text-xs">
          <span className="max-w-52 truncate">{value.name}</span>
          <button type="button" className="text-destructive underline" onClick={() => onChange(null)}>
            Bỏ
          </button>
        </span>
      )}
    </div>
  );
}
