import { zodResolver } from '@hookform/resolvers/zod';
import { Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { appConfig } from '@/configs/base';
import { appRoutes, canPreviewAdmin } from '@/configs/app-routes';
import {
  LAC_GALLERY,
  LAC_INFO,
  TRAINING_PROGRAMS,
} from '@/configs/center-info';
import { useLogin } from '@/hooks/use-auth';
import { toApiError, validationDetails, normalizeFieldName } from '@/lib/api-error';
import { useAuthStore } from '@/stores/auth';
import {
  V10LacBanner,
  V10Footer,
  v10Btn as btn,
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
      className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[#E8F1FC] text-[#1565C0]"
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

  const fieldCls = 'flex flex-col gap-1 text-[12.5px] text-[#5A6676]';
  const inputCls =
    'w-full rounded-lg border border-[#C9D2DE] bg-white px-2.5 py-2 text-sm text-[#14202E] focus:border-[#1565C0] focus:outline-none focus:ring-2 focus:ring-[#1565C0]/25';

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
            <span id="username-error" role="alert" className="text-[#A3271A]">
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
            <span id="password-error" role="alert" className="text-[#A3271A]">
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
                ? 'border border-[#BFE0C9] bg-[#E3F4E8] text-[#17703A]'
                : 'border border-[#F1D3A6] bg-[#FFF2DF] text-[#8A4B08]',
            )}
          >
            {notice.text}
          </p>
        )}
        {login.isError && (
          <p
            role="alert"
            className="mt-2.5 rounded-[10px] border border-[#EBC3BC] bg-[#FCE7E3] p-2.5 text-[12.5px] text-[#A3271A]"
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
      {canPreviewAdmin(!!appConfig.apiBaseUrl, appConfig.adminDemo) && (
        <>
          <div className="mb-0.5 mt-3.5 flex items-center gap-2.5 text-[12.5px] text-[#6B7A8C]">
            <span className="h-px flex-1 bg-[#D5DCE4]" />
            hoặc
            <span className="h-px flex-1 bg-[#D5DCE4]" />
          </div>
          <Link
            to={appRoutes.demo}
            className={cn(btn, 'mt-3 block w-full text-center font-semibold')}
          >
            Xem thử không cần đăng nhập
          </Link>
        </>
      )}
      <p className="mt-3 text-[12.5px] text-[#5A6676]">
        Bản dùng thử: dữ liệu là minh hoạ, lưu trong trình duyệt của bạn. Tài khoản do quản
        trị hệ thống cấp. Quên mật khẩu: liên hệ quản trị để đặt lại.
      </p>
    </>
  );
}

function ProgramsSection() {
  return (
    <>
      <h2 className="mb-3 mt-1.5 text-[19px] font-semibold">
        Chương trình đào tạo (TT 14/2025/TT-BXD, sửa bởi TT 17/2026/TT-BXD)
      </h2>
      <div className="grid grid-cols-4 gap-3.5 max-[860px]:grid-cols-2">
        {TRAINING_PROGRAMS.map((c) => (
          <div className={cn(card, 'flex flex-col gap-1.5')} key={c.ten}>
            <WheelIcon />
            <b className="text-base">{`Hạng ${c.ten}`}</b>
            <div className="text-[13px] text-[#5A6676]">
              {c.thang} tháng · {c.tong} giờ
            </div>
            <div className="text-[12.5px]">
              Lý thuyết {c.lt} giờ · thực hành {c.th} giờ ·{' '}
              {c.kmKhoa.toLocaleString('vi-VN')} km
            </div>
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
        <span key={x} className="text-[#5A6676]">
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
      <p className="-mt-1.5 mb-3 font-semibold italic text-[#0D47A1]">{LAC_INFO.slogan}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        {LAC_GALLERY.map((g) => (
          <figure
            key={g.img}
            className="m-0 overflow-hidden rounded-xl border border-[#DDE3EB] bg-white"
          >
            <img
              src={import.meta.env.BASE_URL + 'landing/' + g.img + '.jpg'}
              alt={g.caption}
              loading="lazy"
              className="block h-[170px] w-full object-cover"
            />
            <figcaption className="px-2.5 py-2 text-[12.5px] text-[#5A6676]">
              {g.caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-3.5 grid grid-cols-3 gap-3.5 max-[900px]:grid-cols-2">
        <div className={card}>
          <b>{LAC_INFO.ten}</b>
          <div className="text-[12.5px] text-[#5A6676]">
            Cơ quan chủ quản: {LAC_INFO.chuquan}
          </div>
          <div className="mt-1.5 text-[13px]">
            {LAC_INFO.tru}
            <br />
            ĐT {LAC_INFO.dt} · {LAC_INFO.email}
            <br />
            <a href={LAC_INFO.web} target="_blank" rel="noopener" className="text-[#1565C0]">
              lac.edu.vn
            </a>{' '}
            ·{' '}
            <a href={LAC_INFO.fb} target="_blank" rel="noopener" className="text-[#1565C0]">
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
          <div className="mt-1 text-[12.5px] text-[#5A6676]">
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
          <p className="m-0 mt-1.5 text-xs text-[#5A6676]">
            Địa chỉ theo đơn vị hành chính 2 cấp (từ 01/7/2025). Số máy bàn mã 0272 vẫn dùng
            song song với 0276 trong thời gian chuyển tiếp.
          </p>
        </div>
        <div className={card}>
          <b>Căn cứ pháp lý</b>
          {li(LAC_INFO.cancu)}
        </div>
      </div>
      <div className={cn(card, 'mt-[22px] flex flex-wrap items-center gap-4 border-l-4 border-l-[#1565C0]')}>
        <span
          aria-hidden
          className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-[#E8F1FC] text-[#1565C0]"
        >
          <Phone size={22} />
        </span>
        <div className="min-w-[220px] flex-1">
          <div className="text-[12.5px] text-[#5A6676]">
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
  return (
    <div className="min-h-screen bg-[#F3F6FA] font-sans text-[14px] leading-[1.45] text-[#14202E]">
      <V10LacBanner
        pos="center 55%"
        side={
          <div className={cn(card, 'text-[#14202E]')}>
            <LoginCardInner />
          </div>
        }
      />
      <div className="mx-auto max-w-[1180px] px-5 pb-7">
        <ProgramsSection />
        <OrgSection />
      </div>
      <V10Footer />
    </div>
  );
}
