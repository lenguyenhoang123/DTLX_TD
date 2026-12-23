import { useState, type ReactNode } from 'react';
import { Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { appRoutes } from '@/configs/app-routes';
import { appConfig } from '@/configs/base';
import {
  CENTER_INFO,
  LAC_INFO,
  TS_COSO,
  TS_DOT,
  TS_HOCPHI,
} from '@/configs/center-info';

// ============ Design tokens sitev10 (scoped bằng class Tailwind) ============
// brand #1565C0 / brand-d #0D47A1 / brand-l #E8F1FC / ink #14202E /
// muted #5A6676 / line #DDE3EB / bg #F3F6FA / lacb #0033CC / gold #F6C343

export const v10Card =
  'rounded-xl border border-[#DDE3EB] bg-white p-4 shadow-[0_1px_2px_rgba(15,42,71,0.04)]';
export const v10Btn =
  'inline-block cursor-pointer rounded-lg border border-[#DDE3EB] bg-white px-3.5 py-2 text-sm font-medium text-[#14202E] no-underline hover:border-[#B9C4D2]';
export const v10BtnPri = cn(
  v10Btn,
  'border-[#1565C0] bg-[#1565C0] text-white hover:bg-[#0D47A1]',
);
export const v10Field = 'flex flex-col gap-1 text-[12.5px] text-[#5A6676]';
export const v10Input =
  'w-full rounded-lg border border-[#C9D2DE] bg-white px-2.5 py-2 text-sm text-[#14202E] focus:border-[#1565C0] focus:outline-none focus:ring-2 focus:ring-[#1565C0]/25';
export const v10Req = <span className="text-[#A3271A]">*</span>;

export const V10_PILL: Record<string, string> = {
  blue: 'bg-[#E8F1FC] text-[#1565C0] border-[#C9DCF6]',
  ok: 'bg-[#E3F4E8] text-[#17703A] border-[#BFE0C9]',
  warn: 'bg-[#FFF2DF] text-[#8A4B08] border-[#F1D3A6]',
  bad: 'bg-[#FCE7E3] text-[#A3271A] border-[#EBC3BC]',
  gray: 'bg-[#EEF1F5] text-[#5A6676] border-[#DDE3EB]',
};
export const v10Pill = (tone: keyof typeof V10_PILL = 'gray') =>
  cn(
    'inline-block whitespace-nowrap rounded-full border px-2.5 py-[3px] text-xs font-semibold',
    V10_PILL[tone],
  );

const LOGO = import.meta.env.BASE_URL + 'landing/logo.jpg';
// Logo động: GET /public/logo 302 → presigned MinIO (center.info
// .logo_file_key). 404/lỗi → rớt về asset tĩnh.
const LOGO_API = `${appConfig.apiBaseUrl}/api/v1/public/logo`;
function BannerLogo({ className }: { className?: string }) {
  const [src, setSrc] = useState(LOGO_API);
  return (
    <img
      src={src}
      onError={() => {
        if (src !== LOGO) setSrc(LOGO);
      }}
      alt="Logo trung tâm"
      className={className}
    />
  );
}
export const landingImg = (key: string) =>
  import.meta.env.BASE_URL + 'landing/' + key + '.jpg';

export const vnDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};
export const todayIso = () => new Date().toISOString().slice(0, 10);

// ============ Banner .lacb (2 chế độ: landing đầy đủ / compact) ============

export type V10BannerRow = {
  hangLbl: string;
  code: string;
  cs: string;
  kg: string;
  old?: boolean;
};
export type V10BannerFee = { hang: string; phi: number | null };

const DEFAULT_ROWS: V10BannerRow[] = TS_DOT.map((x) => ({
  hangLbl: x.hangLbl,
  code: x.ten,
  cs: TS_COSO.find((c) => c.id === x.coso)?.nhan ?? x.coso,
  kg: x.kg,
}));
const DEFAULT_FEES: V10BannerFee[] = TS_HOCPHI.map((f) => ({ ...f }));

export function LacPhotos() {
  const shots: Array<[string, string]> = [
    ['san', 'Sân tập sa hình của trung tâm'],
    ['xe', 'Xe tập lái trên sân'],
    ['tuyensinh', 'Phòng tuyển sinh'],
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {shots.map(([k, alt]) => (
        <img
          key={k}
          src={landingImg(k)}
          alt={alt}
          loading="lazy"
          className="h-[120px] w-full rounded-[10px] border-2 border-white/70 object-cover first:col-span-2 first:h-[170px]"
        />
      ))}
    </div>
  );
}

function BannerNavLinks() {
  const lk =
    'rounded-lg px-2.5 py-[7px] text-[13px] font-semibold text-white no-underline hover:bg-white/[.12]';
  return (
    <>
      <Link to={appRoutes.admissions} className={lk}>
        Nộp hồ sơ
      </Link>
      <Link to={appRoutes.admissionsLookup} className={lk}>
        Tra cứu hồ sơ
      </Link>
      <Link to={appRoutes.login} className={lk}>
        Trang chủ
      </Link>
    </>
  );
}

export function V10LacBanner({
  compact = false,
  side,
  bg = 'san',
  pos = 'center 60%',
  rows = DEFAULT_ROWS,
  fees = DEFAULT_FEES,
}: {
  /** compact = banner của trang nộp hồ sơ / tra cứu (không CTA, link nav) */
  compact?: boolean;
  /** Nội dung cột phải; 'photos' = 3 ảnh như v10 */
  side: ReactNode | 'photos';
  bg?: 'san' | 'xe' | 'daxe' | 'tuyensinh' | 'hoitruong';
  pos?: string;
  rows?: V10BannerRow[];
  fees?: V10BannerFee[];
}) {
  const today = todayIso();
  const show = compact ? rows.filter((x) => x.kg >= today).slice(0, 3) : rows;
  const display = show.length ? show : rows.slice(-2);
  const tels = TS_COSO.map((c) => c.dt.split('·')[0].trim());
  return (
    <div
      className="relative bg-[#0033CC] bg-cover text-white"
      style={{
        backgroundImage: `url(${landingImg(bg)})`,
        backgroundPosition: pos,
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,rgba(0,28,110,0.97)_0%,rgba(0,51,204,0.9)_42%,rgba(0,51,204,0.55)_72%,rgba(0,40,150,0.35)_100%)]" />
      <div className="relative">
        <div className="h-1.5 bg-[linear-gradient(90deg,#E31E24_0_33%,#F6C343_33%_66%,#2E9E4A_66%_100%)]" />
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3.5 px-5 py-3.5">
          <BannerLogo className="h-[62px] w-[62px] rounded-full bg-white object-cover p-0.5 shadow-[0_2px_10px_rgba(0,0,0,0.25)]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#F6C343]">
              Trường Cao đẳng Long An
            </div>
            <div className="text-lg font-bold leading-[1.2]">
              Trung tâm Đào tạo và Sát hạch lái xe
            </div>
          </div>
          <div className="flex-1" />
          {compact ? (
            <BannerNavLinks />
          ) : (
            tels.map((t) => (
              <a
                key={t}
                href={'tel:' + t.replace(/\s/g, '')}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/[.12] px-3 py-[7px] text-[13px] font-semibold text-white no-underline"
              >
                <Phone size={15} />
                {t}
              </a>
            ))
          )}
        </div>
        <div
          className={cn(
            'mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-center gap-7 px-5 pt-2.5 max-[900px]:grid-cols-1',
            compact ? 'pb-[26px]' : 'pb-[34px]',
          )}
        >
          <div>
            <span className="inline-block rounded-md bg-[#F6C343] px-3 py-[5px] text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-[#7A1A00]">
              Thông báo tuyển sinh
            </span>
            <h1 className="mb-1.5 mt-3 text-[38px] font-extrabold leading-[1.15] tracking-[-0.01em] [text-shadow:0_2px_12px_rgba(0,0,0,0.25)] max-[600px]:text-[28px]">
              Học lái xe ô tô <em className="not-italic text-[#FFD34D]">hạng B, C1</em>
              {!compact && (
                <>
                  <br />
                  nâng hạng D · mô tô A1
                </>
              )}
            </h1>
            <p className="mb-4 font-serif text-[19px] italic text-[#E8F0FF] max-[600px]:text-base">
              {LAC_INFO.slogan}
            </p>
            <div className="flex max-w-[560px] flex-col gap-2">
              {display.map((x) => {
                const old = x.old ?? x.kg < today;
                return (
                  <div
                    key={x.code}
                    className={cn(
                      'grid grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[10px] bg-white/[.96] px-3 py-2 text-[13.5px] text-[#14202E] shadow-[0_4px_14px_rgba(0,0,0,0.15)]',
                      old && 'opacity-75',
                    )}
                  >
                    <span className="whitespace-nowrap rounded-md bg-[#0033CC] px-[9px] py-[3px] text-[12.5px] font-bold text-white">
                      {x.hangLbl}
                    </span>
                    <span>
                      Khoá <b>{x.code}</b> · {x.cs}
                    </span>
                    <span className="whitespace-nowrap font-bold text-[#E31E24]">
                      {old ? 'Đã KG ' : 'KG '}
                      {vnDate(x.kg)}
                    </span>
                  </div>
                );
              })}
            </div>
            {fees.length > 0 && (
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                {fees.map((f) => (
                  <div
                    key={f.hang}
                    className="rounded-xl border-l-[5px] border-l-[#E31E24] bg-white px-3.5 py-2 text-[#14202E]"
                  >
                    <small className="block text-xs text-[#5A6676]">
                      Học phí hạng {f.hang}
                    </small>
                    <b className="text-[21px] text-[#E31E24]">
                      {f.phi ? `${f.phi.toLocaleString('vi-VN')}đ` : 'Liên hệ'}
                    </b>
                  </div>
                ))}
              </div>
            )}
            {!compact && (
              <div className="mt-[18px] flex flex-wrap gap-2.5">
                <Link
                  to={appRoutes.admissions}
                  className="rounded-[10px] bg-[#E31E24] px-[18px] py-3 text-[15px] font-bold text-white no-underline shadow-[0_6px_18px_rgba(227,30,36,0.4)] hover:bg-[#C3151B]"
                >
                  Nộp hồ sơ online
                </Link>
                <Link
                  to={appRoutes.admissionsLookup}
                  className="rounded-[10px] bg-white px-[18px] py-3 text-[15px] font-bold text-[#0033CC] no-underline"
                >
                  Tra cứu hồ sơ
                </Link>
              </div>
            )}
            <div className="mt-2.5 text-[12.5px] text-[#DCE6FF]">
              Có hợp đồng đào tạo, không phát sinh chi phí · Văn phòng nhận hồ sơ hằng ngày
              · Phòng tuyển sinh {LAC_INFO.tsDt}
            </div>
          </div>
          <div className="flex w-full max-w-[420px] flex-col gap-3 justify-self-end max-[900px]:justify-self-start">
            {side === 'photos' ? <LacPhotos /> : side}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ Các khối nhỏ tái dùng ============

export function V10StepHead({ n, children }: { n: number; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-base font-semibold">
      <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[#1565C0] text-[12.5px] font-bold text-white">
        {n}
      </span>
      {children}
    </h2>
  );
}

export function V10Steps({
  steps,
}: {
  steps: ReadonlyArray<readonly [string, boolean]>;
}) {
  const nowIdx = steps.findIndex(([, done]) => !done);
  return (
    <ol className="m-0 list-none p-0">
      {steps.map(([label, done], i) => (
        <li
          key={label}
          className={cn(
            'relative py-1.5 pl-[34px] text-[13.5px]',
            done
              ? 'text-[#14202E]'
              : i === nowIdx
                ? 'font-bold text-[#1565C0]'
                : 'text-[#5A6676]',
          )}
        >
          <span
            className={cn(
              'absolute left-0 top-1 grid h-6 w-6 place-items-center rounded-full text-xs',
              done
                ? 'bg-[#17703A] text-white'
                : i === nowIdx
                  ? 'bg-[#1565C0] text-white'
                  : 'bg-[#EEF1F5]',
            )}
          >
            {done ? '✓' : i + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}

export function V10Footer() {
  return (
    <footer className="flex flex-wrap gap-[18px] bg-[#0F2A47] px-[22px] py-3.5 text-[12.5px] text-[#B9C7D8]">
      <span>
        Thiết kế: <b className="text-white">Thầy Thành CN</b> ·{' '}
        <a href="tel:0916668839" className="text-white">
          0916.66.88.39
        </a>
      </span>
      <span>
        <b className="text-white">{CENTER_INFO.ten}</b>
      </span>
      <span>{CENTER_INFO.diachi}</span>
      <span>{CENTER_INFO.dt}</span>
      <span>Dữ liệu lưu trên máy chủ của trung tâm.</span>
    </footer>
  );
}
