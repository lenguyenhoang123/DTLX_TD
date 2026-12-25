import { zodResolver } from '@hookform/resolvers/zod';
import { Phone } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { appConfig } from '@/configs/base';
import { usePublicAdmissionCatalog, type ApiPublicAdmissionCatalog } from '@/api/admissions';
import type { PublicAdmissionCatalogCenter } from '@/api/models/publicAdmissionCatalogCenter';
import { publicTrainingCards } from '@/configs/center-info';
import { mapApiPrograms } from '@/components/features/admissions/admissions-domain';
import { publicBannerFees, publicCenterDetails, publicPhoneLink } from '@/lib/public-center';
import { useLogin } from '@/hooks/use-auth';
import { toApiError, validationDetails, normalizeFieldName } from '@/lib/api-error';
import { useAuthStore } from '@/stores/auth';
import { canPreviewAdmin } from '@/configs/app-routes';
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
  const canPreview = canPreviewAdmin(!!appConfig.apiBaseUrl, appConfig.adminDemo);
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
      {canPreview && (
        <>
          <div className="mb-0.5 mt-3.5 flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            hoặc
            <span className="h-px flex-1 bg-border" />
          </div>
          <Link
            to="/demo"
            className="flex w-full items-center justify-center rounded-lg border border-border bg-white px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Xem thử không cần đăng nhập
          </Link>
          <p className="mt-3 text-[12.5px] text-muted-foreground">
            Bản dùng thử: dữ liệu là minh hoạ, lưu trong trình duyệt của bạn.
          </p>
        </>
      )}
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
              {c.durationLabel} · {c.total_hours} giờ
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

// ===== Catalog center map helpers =====
// `center` là map tự do từ `center.info` — field nào trống/vắng thì
// không render (không fallback — admin xoá trong Cài đặt là ẩn luôn).

const cstr = (m: PublicAdmissionCatalogCenter | undefined, k: string): string =>
  typeof m?.[k] === 'string' ? (m[k] as string).trim() : '';

const carr = (m: PublicAdmissionCatalogCenter | undefined, k: string): string[] =>
  Array.isArray(m?.[k])
    ? (m[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : [];

function OrgSection({ center }: { center?: PublicAdmissionCatalogCenter }) {
  if (!cstr(center, 'name')) return null;
  const li = (items: readonly string[]) => (
    <ul className="ml-[18px] mt-1 list-disc text-[13px] leading-[1.65]">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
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
  const website = cstr(center, 'website');
  const facebook = cstr(center, 'facebook');
  const webHost = website.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const contactName = cstr(center, 'contact_name');
  const contactPhone = cstr(center, 'contact_phone');
  const contactTel = publicPhoneLink(contactPhone);
  const name = cstr(center, 'name');
  const parentOrg = cstr(center, 'parent_org');
  const authority = cstr(center, 'authority');
  const address = cstr(center, 'address');
  const phone = cstr(center, 'phone');
  const email = cstr(center, 'email');
  const slogan = cstr(center, 'slogan');
  const board = carr(center, 'board');
  const departments = carr(center, 'departments');
  const faculties = carr(center, 'faculties');
  const subUnits = carr(center, 'sub_units');
  const facilities = carr(center, 'facilities');
  const authorities = carr(center, 'authorities');
  const legalBases = carr(center, 'legal_bases');
  const trainingScope = cstr(center, 'training_scope');
  const examScope = cstr(center, 'exam_scope');
  const enrollmentPhones = cstr(center, 'enrollment_phones');
  const enrollmentPoints = cstr(center, 'enrollment_points');
  // Card rỗng hoàn toàn thì ẩn hẳn (admin xoá hết data = block biến mất).
  const hasCard1 = !!(
    parentOrg || authority || address || phone || email ||
    website || facebook || board.length
  );
  const hasCard2 = departments.length + faculties.length > 0;
  const hasCard3 = !!(
    trainingScope || examScope || enrollmentPhones || enrollmentPoints ||
    carr(center, 'leaders').length || subUnits.length || facilities.length
  );
  const hasBottom = authorities.length + legalBases.length > 0;
  return (
    <>
      {name && (
        <h2 className="mb-3 mt-6 text-[19px] font-semibold">{name}</h2>
      )}
      {slogan && (
        <p className="-mt-1.5 mb-3 font-semibold italic text-primary-dark">
          {slogan}
        </p>
      )}
      {(hasCard1 || hasCard2 || hasCard3) && (
      <div className="mt-3.5 grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-3.5">
        {hasCard1 && (
        <div className={card}>
          {parentOrg && <b>{parentOrg}</b>}
          {authority && (
            <div className="text-[12.5px] text-muted-foreground">
              Cơ quan chủ quản: {authority}
            </div>
          )}
          <div className="mt-1.5 text-[13px]">
            {cstr(center, 'tax_code') && (
              <>
                Mã số thuế: {cstr(center, 'tax_code')}
                <br />
              </>
            )}
            {cstr(center, 'facility_code') && (
              <>
                Mã cơ sở đào tạo: {cstr(center, 'facility_code')}
                <br />
              </>
            )}
            {trainingScope && (
              <>
                Hạng đào tạo: {trainingScope}
                <br />
              </>
            )}
            {address && (
              <>
                {address}
                <br />
              </>
            )}
            {phone && `ĐT ${phone}`}
            {phone && email && ' · '}
            {email}
            {(website || facebook) && (
              <>
                <br />
                {website && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener"
                    className="text-primary"
                  >
                    {webHost || website}
                  </a>
                )}
                {website && facebook && ' · '}
                {facebook && (
                  <a
                    href={facebook}
                    target="_blank"
                    rel="noopener"
                    className="text-primary"
                  >
                    Fanpage
                  </a>
                )}
              </>
            )}
          </div>
          {board.length > 0 && (
            <>
              <div className="mt-2.5 text-[13px] font-semibold">Ban Giám hiệu</div>
              {li(board)}
            </>
          )}
        </div>
        )}
        {hasCard2 && (
        <div className={card}>
          <b>Cơ cấu tổ chức</b>
          {departments.length > 0 && (
            <>
              <div className="mt-1.5 text-[13px] font-semibold">Phòng, trung tâm</div>
              {dGrid(departments)}
            </>
          )}
          {faculties.length > 0 && (
            <>
              <div className="mt-2 text-[13px] font-semibold">
                {faculties.length} khoa
              </div>
              {dGrid(faculties, 'Khoa ')}
            </>
          )}
        </div>
        )}
        {hasCard3 && (
        <div className={card}>
          <div className="mt-1 text-[13px]">
            {trainingScope && (
              <>
                Đào tạo: <b>{trainingScope}</b>
                <br />
              </>
            )}
            {examScope && (
              <>
                {examScope}
                <br />
              </>
            )}
            {enrollmentPhones && `Phòng tuyển sinh: ${enrollmentPhones}`}
          </div>
          {carr(center, 'leaders').length > 0 && (
            <>
              <div className="mt-2 text-[13px] font-semibold">Người đứng đầu</div>
              {li(carr(center, 'leaders'))}
            </>
          )}
          {enrollmentPoints && (
            <div className="mt-1 text-[12.5px] text-muted-foreground">
              {enrollmentPoints}
            </div>
          )}
          {subUnits.length > 0 && (
            <>
              <div className="mt-1.5 text-[13px] font-semibold">
                Bộ phận (theo phần mềm)
              </div>
              {li(subUnits)}
            </>
          )}
          {facilities.length > 0 && (
            <>
              <div className="mt-2 text-[13px] font-semibold">Các cơ sở của trường</div>
              {li(facilities)}
            </>
          )}
        </div>
        )}
      </div>
      )}
      {hasBottom && (
      <div className="mt-3.5 grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3.5">
        {authorities.length > 0 && (
        <div className={card}>
          <b>Cơ quan quản lý</b>
          {li(authorities)}
          <p className="m-0 mt-1.5 text-xs text-muted-foreground">
            Địa chỉ theo đơn vị hành chính 2 cấp (từ 01/7/2025). Số máy bàn mã 0272 vẫn dùng
            song song với 0276 trong thời gian chuyển tiếp.
          </p>
        </div>
        )}
        {legalBases.length > 0 && (
        <div className={card}>
          <b>Căn cứ pháp lý</b>
          {li(legalBases)}
        </div>
        )}
      </div>
      )}
      {(contactName || contactPhone) && (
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
            {contactName && (
              <div className="text-[17px] font-bold">Liên hệ {contactName}</div>
            )}
          </div>
          {contactPhone && (
            <a className={btnPri} href={`tel:${contactTel}`}>
              Gọi {contactPhone}
            </a>
          )}
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  const catalogQuery = usePublicAdmissionCatalog();
  const catalog = catalogQuery.data?.data;
  const center = publicCenterDetails(catalog?.center);
  const fees = center.configured
    ? publicBannerFees(mapApiPrograms(catalog?.classes))
    : [];
  return (
    <div className="min-h-screen bg-background font-sans text-[14px] leading-[1.45] text-foreground">
      <main>
        <V10LacBanner
          catalog={catalog}
          catalogError={catalogQuery.isError}
          pos="center 55%"
          fees={fees}
          side={
            <div className={cn(card, 'text-foreground')}>
              <LoginCardInner />
            </div>
          }
        />
        <div className="mx-auto max-w-[1180px] px-5 pb-7">
          <ProgramsSection catalog={catalog} />
          <OrgSection center={catalog?.center} />
        </div>
      </main>
      <V10Footer catalog={catalog} />
    </div>
  );
}
