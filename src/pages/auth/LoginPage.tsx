import { zodResolver } from '@hookform/resolvers/zod';
import { Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { appConfig } from '@/configs/base';
import { usePublicAdmissionCatalog, type ApiPublicAdmissionCatalog } from '@/api/admissions';
import {
  LAC_GALLERY,
  LAC_INFO,
  publicTrainingCards,
} from '@/configs/center-info';
import { useLogin } from '@/hooks/use-auth';
import { toApiError, validationDetails, normalizeFieldName } from '@/lib/api-error';
import { useAuthStore } from '@/stores/auth';
import {
  V10LacBanner,
  V10Footer,
  v10BtnPri as btnPri,
  v10Card as card,
} from '@/components/shared/v10-landing';

const schema = z.object({
  username: z.string().trim().min(1, 'Vui lòng nhập tên đăng nhập.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});
type LoginForm = z.infer<typeof schema>;

const SESSION_NOTICES: Record<string, { text: string; tone: 'warn' | 'ok' }> = {
  expired: {
    text: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
    tone: 'warn',
  },
  password_changed: {
    text: 'Đổi mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.',
    tone: 'ok',
  },
  account_disabled: {
    text: 'Tài khoản đã bị vô hiệu hoá. Liên hệ quản trị viên.',
    tone: 'warn',
  },
  server_unavailable: {
    text: 'Không kết nối được máy chủ xác thực. Vui lòng thử lại sau.',
    tone: 'warn',
  },
};

function loginErrorMessage(error: unknown): string {
  const err = toApiError(error);
  switch (err.code) {
    case 'UNAUTHORIZED':
      return 'Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đang bị khoá.';
    case 'TOO_MANY_REQUESTS':
      return 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.';
    case 'NETWORK_ERROR':
      return 'Không thể kết nối đến máy chủ.';
    case 'TIMEOUT':
      return 'Yêu cầu quá thời gian chờ. Vui lòng thử lại.';
    default:
      return 'Đăng nhập không thành công. Vui lòng thử lại.';
  }
}

function WheelIcon() {
  return (
    <span
      aria-hidden
      className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-primary-soft text-primary"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="h-[22px] w-[22px]"
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="2.5" />
        <path d="M12 3v6.5M4.5 15.5l5.3-2.3M19.5 15.5l-5.3-2.3" />
      </svg>
    </span>
  );
}

function LoginCardInner() {
  const login = useLogin();
  const endReason = useAuthStore((s) => s.sessionEndReason);
  const notice = endReason ? SESSION_NOTICES[endReason] : undefined;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit((values) => {
    if (login.isPending) return;
    login.mutate(values, {
      onError: (error) => {
        if (toApiError(error).code === 'VALIDATION_FAILED')
          for (const detail of validationDetails(error)) {
            const field = normalizeFieldName(detail.field ?? '');
            if (field === 'username' || field === 'password')
              setError(field, { type: 'server', message: detail.message });
          }
      },
    });
  });

  const fieldCls = 'flex flex-col gap-1 text-[12.5px] text-muted-foreground';
  const inputCls =
    'w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25';

  return (
    <>
      <h2 className="mb-2.5 text-base font-semibold">Đăng nhập</h2>
      <form onSubmit={onSubmit} noValidate>
        <label className={fieldCls} htmlFor="username">
          Tên đăng nhập
          <input
            id="username"
            autoComplete="username"
            className={inputCls}
            aria-invalid={!!errors.username}
            aria-describedby={errors.username ? 'username-error' : undefined}
            {...register('username')}
          />
          {errors.username && (
            <span id="username-error" role="alert" className="text-destructive">
              {errors.username.message}
            </span>
          )}
        </label>
        <label className={cn(fieldCls, 'mt-2.5')} htmlFor="password">
          Mật khẩu
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className={inputCls}
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? 'password-error' : undefined}
            {...register('password')}
          />
          {errors.password && (
            <span id="password-error" role="alert" className="text-destructive">
              {errors.password.message}
            </span>
          )}
        </label>
        {notice && (
          <p
            role="status"
            className={cn(
              'mt-2.5 rounded-[10px] p-2.5 text-[12.5px]',
              notice.tone === 'ok'
                ? 'border border-success/30 bg-success-soft text-success'
                : 'border border-warning/30 bg-warning-soft text-warning',
            )}
          >
            {notice.text}
          </p>
        )}
        {login.isError && (
          <p
            role="alert"
            className="mt-2.5 rounded-[10px] border border-destructive/30 bg-destructive-soft p-2.5 text-[12.5px] text-destructive"
          >
            {loginErrorMessage(login.error)}
          </p>
        )}
        <button
          type="submit"
          className={cn(btnPri, 'mt-3.5 w-full')}
          disabled={login.isPending || !appConfig.apiBaseUrl}
        >
          {login.isPending ? 'Đang xác thực...' : 'Đăng nhập'}
        </button>
      </form>
      <p className="mt-3 text-[12.5px] text-muted-foreground">
        Tài khoản do quản trị hệ thống cấp. Quên mật khẩu: liên hệ quản trị để đặt lại.
      </p>
    </>
  );
}

function ProgramsSection({ catalog }: { catalog?: ApiPublicAdmissionCatalog }) {
  return (
    <>
      <h2 className="mb-3 mt-1.5 text-[19px] font-semibold">
        Chương trình đào tạo (TT 14/2025/TT-BXD, sửa bởi TT 17/2026/TT-BXD)
      </h2>
      <div className="grid grid-cols-5 gap-3.5 max-[860px]:grid-cols-2">
        {publicTrainingCards(catalog?.training_programs).map((c) => (
          <div className={cn(card, 'flex flex-col gap-1.5')} key={c.code}>
            <WheelIcon />
            <b className="text-base">{c.name}</b>
            <div className="text-[13px] text-muted-foreground">
              {c.duration_months > 0 && `${c.duration_months} tháng · `}{c.total_hours} giờ
            </div>
            <div className="text-[12.5px]">
              Lý thuyết {c.theory_hours} giờ · thực hành {c.practice_hours} giờ
              {c.km && ` · ${c.km.toLocaleString('vi-VN')} km`}
            </div>
            {c.campuses.map((p) => (
              <div key={p.campus} className="border-t border-border pt-1.5 text-[12.5px]">
                <b>{catalog?.campuses?.find(({ code }) => code === p.campus)?.short_name || p.campus}</b>
                <div>{p.total_hours} giờ · lý thuyết {p.theory_hours} giờ · thực hành {p.practice_hours} giờ</div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}

function OrgSection() {
  const li = (items: readonly (readonly [string, string] | string)[]) => (
    <ul className="ml-[18px] mt-1 list-disc text-[13px] leading-[1.65]">
      {items.map((x, i) => (
        <li key={i}>{Array.isArray(x) ? `${x[0]}: ${x[1]}` : x}</li>
      ))}
    </ul>
  );
  const dGrid = (items: readonly string[], prefix = '') => (
    <div className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-1.5 text-[12.5px]">
      {items.map((x) => (
        <span key={x} className="text-muted-foreground">
          {prefix}
          {x}
        </span>
      ))}
    </div>
  );
  return (
    <>
      <h2 className="mb-3 mt-6 text-[19px] font-semibold">
        Trung tâm đào tạo lái xe – Trường Cao đẳng Long An
      </h2>
      <p className="-mt-1.5 mb-3 font-semibold italic text-primary-dark">{LAC_INFO.slogan}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {LAC_GALLERY.map((g) => (
          <figure
            key={g.img}
            className="m-0 overflow-hidden rounded-xl border border-border bg-white"
          >
            <img
              src={import.meta.env.BASE_URL + 'landing/' + g.img + '.jpg'}
              alt={g.caption}
              loading="lazy"
              className="block h-[170px] w-full object-cover"
            />
            <figcaption className="px-2.5 py-2 text-[12.5px] text-muted-foreground">
              {g.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-3.5 grid grid-cols-3 gap-3.5 max-[900px]:grid-cols-2">
        <div className={card}>
          <b>{LAC_INFO.ten}</b>
          <div className="text-[12.5px] text-muted-foreground">
            Cơ quan chủ quản: {LAC_INFO.chuquan}
          </div>
          <div className="mt-1.5 text-[13px]">
            {LAC_INFO.tru}
            <br />
            ĐT {LAC_INFO.dt} · {LAC_INFO.email}
            <br />
            <a href={LAC_INFO.web} target="_blank" rel="noopener" className="text-primary">
              lac.edu.vn
            </a>{' '}
            ·{' '}
            <a href={LAC_INFO.fb} target="_blank" rel="noopener" className="text-primary">
              Fanpage
            </a>
          </div>
          <div className="mt-2.5 text-[13px] font-semibold">Ban Giám hiệu</div>
          {li(LAC_INFO.bgh)}
        </div>
        <div className={card}>
          <b>Cơ cấu tổ chức</b>
          <div className="mt-1.5 text-[13px] font-semibold">Phòng, trung tâm</div>
          {dGrid(LAC_INFO.phong)}
          <div className="mt-2 text-[13px] font-semibold">7 khoa</div>
          {dGrid(LAC_INFO.khoa, 'Khoa ')}
        </div>
        <div className={card}>
          <b>Trung tâm Đào tạo lái xe</b>
          <div className="mt-1 text-[13px]">
            Đào tạo: <b>{LAC_INFO.daotao}</b>
            <br />
            {LAC_INFO.sathach}
            <br />
            Phòng tuyển sinh: {LAC_INFO.tsDt} · 0393 121 280
          </div>
          <div className="mt-1 text-[12.5px] text-muted-foreground">
            Hai điểm ghi danh: 740 Đỗ Trình Thoại (Phường Long An) và 277 QL1A (Bến Lức)
          </div>
          <div className="mt-1.5 text-[13px] font-semibold">Bộ phận (theo phần mềm)</div>
          {li(LAC_INFO.ttlx)}
          <div className="mt-2 text-[13px] font-semibold">Các cơ sở của trường</div>
          {li(LAC_INFO.coso.map((x) => `${x[0]} – ${x[1]} – ${x[2]}`))}
        </div>
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-3.5 max-[900px]:grid-cols-1">
        <div className={card}>
          <b>Cơ quan quản lý</b>
          {li(LAC_INFO.quanly)}
          <p className="m-0 mt-1.5 text-xs text-muted-foreground">
            Địa chỉ theo đơn vị hành chính 2 cấp (từ 01/7/2025). Số máy bàn mã 0272 vẫn dùng
            song song với 0276 trong thời gian chuyển tiếp.
          </p>
        </div>
        <div className={card}>
          <b>Căn cứ pháp lý</b>
          {li(LAC_INFO.cancu)}
        </div>
      </div>
      <div className={cn(card, 'mt-[22px] flex flex-wrap items-center gap-4 border-l-4 border-l-primary')}>
        <span
          aria-hidden
          className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <Phone size={22} />
        </span>
        <div className="min-w-[220px] flex-1">
          <div className="text-[12.5px] text-muted-foreground">
            Đơn vị nhận thiết kế, triển khai và quản lý phần mềm
          </div>
          <div className="text-[17px] font-bold">Liên hệ Thầy Thành CN</div>
        </div>
        <a className={btnPri} href="tel:0916668839">
          Gọi 0916.66.88.39
        </a>
      </div>
    </>
  );
}

export default function LoginPage() {
  const catalogQuery = usePublicAdmissionCatalog();
  const catalog = catalogQuery.data?.data;
  return (
    <div className="min-h-screen bg-background font-sans text-[14px] leading-[1.45] text-foreground">
      <V10LacBanner
        catalog={catalog}
        catalogError={catalogQuery.isError}
        pos="center 55%"
        side={
          <div className={cn(card, 'text-foreground')}>
            <LoginCardInner />
          </div>
        }
      />
      <div className="mx-auto max-w-[1180px] px-5 pb-7">
        <ProgramsSection catalog={catalog} />
        <OrgSection />
      </div>
      <V10Footer />
    </div>
  );
}
