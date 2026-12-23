import { appConfig } from '@/configs/base';
import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LICENSES, type License } from './v16j-domain';
import type { Profile } from './learner-storage';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultKind: License;
  onEnter: (p: Profile) => void;
};
export function LearnerLogin({ open, onOpenChange, defaultKind, onEnter }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/45" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-white p-5 shadow-xl sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <img
                src={appConfig.logoUrl}
                alt="Logo T51"
                width={56}
                height={56}
                className="mb-3 h-14 w-14 bg-white object-contain"
              />
              <Dialog.Title className="text-xl font-bold text-slate-900">
                Đăng nhập học viên
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm leading-relaxed text-slate-600">
                Tạo hoặc mở hồ sơ học trên trình duyệt này. Chưa xác thực tài khoản trung tâm hay
                đồng bộ dữ liệu với máy chủ.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng đăng nhập"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </Dialog.Close>
          </div>
          {open && (
            <LoginForm
              defaultKind={defaultKind}
              onEnter={onEnter}
              onCancel={() => onOpenChange(false)}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function LoginForm({
  defaultKind,
  onEnter,
  onCancel,
}: {
  defaultKind: License;
  onEnter: (p: Profile) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(''),
    [phone, setPhone] = useState(''),
    [kind, setKind] = useState<License>(defaultKind),
    [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (!name.trim() || !/^0\d{9}$/.test(cleaned)) {
      setError('Nhập họ tên và số điện thoại Việt Nam 10 chữ số.');
      return;
    }
    onEnter({ name: name.trim(), phone: cleaned, kind });
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-medium">
        Họ và tên
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 h-11 w-full rounded-lg border px-3"
          required
          autoComplete="name"
        />
      </label>
      <label className="block text-sm font-medium">
        Số điện thoại
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1 h-11 w-full rounded-lg border px-3"
          required
          autoComplete="tel"
        />
      </label>
      <label className="block text-sm font-medium">
        Hạng đang học
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as License)}
          className="mt-1 h-11 w-full rounded-lg border px-3"
        >
          {LICENSES.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        Tiến độ học của khách được giữ riêng. Bạn có thể quay về chế độ khách bất kỳ lúc nào sau khi
        kết thúc bài thi.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full bg-primary hover:bg-primary-dark">
        Vào học
      </Button>
      <Button type="button" variant="outline" className="w-full" onClick={onCancel}>
        Tiếp tục với tư cách khách
      </Button>
    </form>
  );
}
