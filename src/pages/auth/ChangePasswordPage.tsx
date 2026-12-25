import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CenterLogo } from '@/components/shared/v10-landing';
import { useChangePassword, useLogout } from '@/hooks/use-auth';
import { toApiError, validationDetails, normalizeFieldName } from '@/lib/api-error';
import '@/components/layout/admin-shell.css';

const schema = z
  .object({
    current_password: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại.'),
    new_password: z.string().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự.'),
    confirm_password: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    path: ['confirm_password'],
    message: 'Mật khẩu nhập lại không khớp.',
  })
  .refine((v) => v.new_password !== v.current_password, {
    path: ['new_password'],
    message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  });
type Form = z.infer<typeof schema>;

function errorMessage(error: unknown): string {
  const err = toApiError(error);
  switch (err.code) {
    case 'UNAUTHORIZED':
      return /password/i.test(err.message)
        ? 'Mật khẩu hiện tại không đúng.'
        : 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 'TOO_MANY_REQUESTS':
      return 'Thao tác quá thường xuyên. Vui lòng thử lại sau.';
    case 'NETWORK_ERROR':
      return 'Không thể kết nối đến máy chủ.';
    default:
      return 'Không đổi được mật khẩu. Vui lòng thử lại.';
  }
}

export default function ChangePasswordPage() {
  const mutation = useChangePassword();
  const logout = useLogout();
  const [show, setShow] = useState<Record<string, boolean>>({});
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Form>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(({ current_password, new_password }) => {
    if (mutation.isPending) return;
    mutation.mutate(
      { current_password, new_password },
      {
        onError: (error) => {
          for (const detail of validationDetails(error)) {
            const field = normalizeFieldName(detail.field ?? '');
            if (field === 'current_password' || field === 'new_password')
              setError(field, { type: 'server', message: detail.message });
          }
        },
      },
    );
  });

  const passwordField = (
    id: 'current_password' | 'new_password' | 'confirm_password',
    label: string,
    autoComplete: string,
    placeholder: string,
  ) => (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={show[id] ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="pr-11"
          aria-invalid={!!errors[id]}
          aria-describedby={errors[id] ? `${id}-error` : undefined}
          {...register(id)}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
          aria-label={show[id] ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={!!show[id]}
          onClick={() => setShow((v) => ({ ...v, [id]: !v[id] }))}
        >
          {show[id] ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {errors[id] && (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
          {errors[id]?.message}
        </p>
      )}
    </div>
  );

  return (
    <main className="ops-login">
      <aside className="ops-login-brand">
        <div className="ops-login-wordmark">
          <CenterLogo alt="" width={48} height={48} />
          <span>
            DTLX360<small>SECURITY GATEWAY</small>
          </span>
        </div>
        <div className="ops-login-brand-copy">
          <span className="ops-login-gold-line" />
          <h2>
            Bảo mật danh tính.
            <br />
            <em>Kích hoạt phiên điều hành.</em>
          </h2>
          <p>
            Thiết lập mật khẩu riêng biệt giúp bảo vệ dữ liệu hồ sơ học viên, tài chính và nhật ký
            kiểm toán của trung tâm.
          </p>
        </div>
        <div className="ops-login-foot">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-primary-soft" />
            MÃ HOÁ PHIÊN XÁC THỰC
          </span>
          <span>DTLX360 · SECURITY</span>
        </div>
      </aside>
      <section className="ops-login-content">
        <div className="ops-login-card">
          <div className="mb-7">
            <div className="ops-login-lock">
              <KeyRound size={23} />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Thiết lập mật khẩu mới</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Đặt mật khẩu mới cho tài khoản quản trị của bạn.
            </p>
          </div>
          <form className="space-y-5" onSubmit={onSubmit}>
            {passwordField(
              'current_password',
              'Mật khẩu hiện tại',
              'current-password',
              'Nhập mật khẩu hiện tại',
            )}
            {passwordField('new_password', 'Mật khẩu mới', 'new-password', 'Ít nhất 8 ký tự')}
            {passwordField(
              'confirm_password',
              'Nhập lại mật khẩu mới',
              'new-password',
              'Nhập lại mật khẩu mới',
            )}
            {mutation.isError && (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive-soft p-3 text-sm font-medium text-destructive"
              >
                {errorMessage(mutation.error)}
              </p>
            )}
            <Button
              type="submit"
              className="w-full min-h-11 font-bold"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full min-h-11"
              onClick={() => void logout()}
            >
              <LogOut size={16} /> Đăng xuất
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Sau khi đổi thành công, hệ thống sẽ chuyển về màn hình đăng nhập với mật khẩu mới.
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
