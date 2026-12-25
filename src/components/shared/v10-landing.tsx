import { useState, type ComponentProps, type ReactNode } from 'react';
import { usePublicAdmissionCatalog, type ApiPublicAdmissionCatalog } from '@/api/admissions';
import { Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { appRoutes } from '@/configs/app-routes';
import { appConfig, centerAsset } from '@/configs/base';
import { intakeStatus, mapApiCoursesToIntakes } from '@/components/features/admissions/admissions-domain';

// ============ Design tokens sitev10 (scoped bằng class Tailwind) ============
// brand #1565C0 / brand-d #0D47A1 / brand-l #E8F1FC / ink #14202E /
// muted #5A6676 / line #DDE3EB / bg #F3F6FA / lacb #0033CC / gold #F6C343

export const v10Card =
  'rounded-xl border border-border bg-white p-4 shadow-[0_1px_2px_rgba(15,42,71,0.04)]';
export const v10Btn =
  'inline-block cursor-pointer rounded-lg border border-border bg-white px-3.5 py-2 text-sm font-medium text-foreground no-underline hover:border-primary/35';
export const v10BtnPri = cn(
  v10Btn,
  'border-primary bg-primary text-white hover:bg-primary-dark',
);
export const v10Field = 'flex flex-col gap-1 text-[12.5px] text-muted-foreground';
export const v10Input =
  'w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25';
export const v10Req = <span className="text-destructive">*</span>;

export const V10_PILL: Record<string, string> = {
  blue: 'bg-primary-soft text-primary border-primary/25',
  ok: 'bg-success-soft text-success border-success/30',
  warn: 'bg-warning-soft text-warning border-warning/30',
  bad: 'bg-destructive-soft text-destructive border-destructive/30',
  gray: 'bg-muted text-muted-foreground border-border',
};
export const v10Pill = (tone: keyof typeof V10_PILL = 'gray') =>
  cn(
    'inline-block whitespace-nowrap rounded-full border px-2.5 py-[3px] text-xs font-semibold',
    V10_PILL[tone],
  );

const LOGO_API = `${appConfig.apiBaseUrl}/api/v1/public/logo`;
const DEFAULT_LOGO = `${import.meta.env.BASE_URL}logo.svg`;
const LOGO_FALLBACK = centerAsset('logo') ?? DEFAULT_LOGO;
let logoApiFailed = false;
export function CenterLogo({ alt = 'Logo trung tâm', ...props }: ComponentProps<'img'>) {
  const [src, setSrc] = useState(logoApiFailed ? LOGO_FALLBACK : LOGO_API);
  return (
    <img
      {...props}
      src={src}
      onError={() => {
        if (src === LOGO_API && !logoApiFailed) {
          logoApiFailed = true;
          setSrc(LOGO_FALLBACK);
        } else if (src !== DEFAULT_LOGO) {
          setSrc(DEFAULT_LOGO);
        }
      }}
      alt={alt}
    />
  );
}
export const landingImg = (key: string) => centerAsset(key);

const classLabel = (label: string) => label.replace(/^(Hạng|Nâng hạng)\s+/i, '');

export function admissionHeadline(labels: Array<{ label: string; upgrade?: boolean }>) {
  const names = (upgrade: boolean) => [
    ...new Set(labels.filter((item) => !!item.upgrade === upgrade).map((item) => classLabel(item.label))),
  ];
  const ordinary = names(false);
  const upgrades = names(true);
  const parts = [
    ordinary.length ? `Học lái xe hạng ${ordinary.join(', ')}` : '',
    upgrades.length > 4 ? 'nhận nâng hạng' : upgrades.length ? `nâng hạng ${upgrades.join(', ')}` : '',
  ].filter(Boolean);
  const text = parts.join(' · ');
  return text ? text[0].toUpperCase() + text.slice(1) : 'Thông tin tuyển sinh';
}

export const vnDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

// ============ Banner .lacb (2 chế độ: landing đầy đủ / compact) ============

export function LacPhotos() {
  const shots: Array<[string, string]> = [
    ['san', 'Sân tập sa hình của trung tâm'],
    ['xe', 'Xe tập lái trên sân'],
    ['tuyensinh', 'Phòng tuyển sinh'],
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {shots.map(([k, alt]) => landingImg(k) && (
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
  catalog,
  catalogError = false,
}: {
  /** compact = banner của trang nộp hồ sơ / tra cứu (không CTA, link nav) */
  compact?: boolean;
  /** Nội dung cột phải; 'photos' = 3 ảnh như v10 */
  side: ReactNode | 'photos';
  bg?: 'san' | 'xe' | 'daxe' | 'tuyensinh' | 'hoitruong';
  pos?: string;
  catalog?: ApiPublicAdmissionCatalog;
  catalogError?: boolean;
}) {
  const courses = mapApiCoursesToIntakes(catalog?.courses);
  const center = catalog?.center as Record<string, unknown> | undefined;
  const parentOrg = typeof center?.parent_org === 'string' ? center.parent_org.trim() : '';
  const centerName = typeof center?.center_name === 'string' && center.center_name.trim()
    ? center.center_name.trim()
    : typeof center?.name === 'string' ? center.name.trim() : '';
  const headline = typeof center?.admission_headline === 'string' ? center.admission_headline.trim() : '';
  const activeClasses = (catalog?.classes ?? []).filter((item) => item.is_active);
  const telList = (catalog?.campuses ?? []).map((campus) => campus.phone?.split('·')[0].trim()).filter((phone): phone is string => Boolean(phone));
  const tels = telList.length ? telList : typeof center?.hotline_primary === 'string' && center.hotline_primary.trim() ? [center.hotline_primary.trim()] : [];
  const admissionPhones = typeof center?.admission_phones === 'string' ? center.admission_phones.trim() : '';
  return (
    <div
      className="relative bg-primary-dark bg-cover text-white"
      style={{
        backgroundImage: landingImg(bg) ? `url(${landingImg(bg)})` : undefined,
        backgroundPosition: pos,
      }}
    >
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,rgba(0,28,110,0.97)_0%,rgba(0,51,204,0.9)_42%,rgba(0,51,204,0.55)_72%,rgba(0,40,150,0.35)_100%)]" />
      <div className="relative">
        <div className="h-1.5 bg-[linear-gradient(90deg,#E31E24_0_33%,#F6C343_33%_66%,#2E9E4A_66%_100%)]" />
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-3.5 px-5 py-3.5">
          <CenterLogo className="h-[62px] w-[62px] rounded-full bg-white object-cover p-0.5 shadow-[0_2px_10px_rgba(0,0,0,0.25)]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.08em] text-primary-soft">
              {parentOrg && parentOrg !== centerName && !centerName.includes(parentOrg) && <>{parentOrg}</>}
            </div>
            <div className="text-lg font-bold leading-[1.2]">
              {centerName || (!catalog && catalogError ? 'Trung tâm Đào tạo và Sát hạch lái xe' : '')}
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
            <span className="inline-block rounded-md bg-primary-soft px-3 py-[5px] text-[12.5px] font-extrabold uppercase tracking-[0.06em] text-primary-dark">
              Thông báo tuyển sinh
            </span>
            <h1 className="mb-1.5 mt-3 text-[38px] font-extrabold leading-[1.15] tracking-[-0.01em] [text-shadow:0_2px_12px_rgba(0,0,0,0.25)] max-[600px]:text-[28px]">
              {headline || admissionHeadline(activeClasses.map((item) => ({ label: item.short_label || item.name || item.code, upgrade: item.is_upgrade })))}
            </h1>
            <p className="mb-4 font-serif text-[19px] italic text-primary-soft max-[600px]:text-base">
              {typeof center?.slogan === 'string' ? center.slogan : ''}
            </p>
            <div className="flex max-h-56 max-w-[560px] flex-col gap-2 overflow-y-auto">
              {!catalog && (catalogError ? (
                <p role="alert">Không tải được danh sách khoá tuyển sinh.</p>
              ) : (
                <div role="status" className="min-h-20 rounded-[10px] border border-white/30 bg-white/10 p-3">
                  Đang tải khoá tuyển sinh…
                </div>
              ))}
              {catalog && courses.length === 0 && <p>Hiện chưa có khoá tuyển sinh.</p>}
              {courses.map((x) => {
                const status = intakeStatus(x);
                const program = catalog?.classes?.find((item) => item.code === x.licenseClass);
                const campus = catalog?.campuses?.find((item) => item.code === x.campus);
                return (
                  <div
                    key={x.id ?? x.code}
                    className={cn(
                      'grid shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[10px] bg-white/[.96] px-3 py-2 text-[13.5px] text-foreground shadow-[0_4px_14px_rgba(0,0,0,0.15)] max-sm:grid-cols-[auto_1fr]',
                      status && 'opacity-75',
                    )}
                  >
                    <span className="whitespace-nowrap rounded-md bg-primary-dark px-[9px] py-[3px] text-[12.5px] font-bold text-white">
                      {program?.short_label || x.licenseClass}
                    </span>
                    <span>
                      Khoá <b>{x.code}</b> · {campus?.short_name || x.campus || 'Trung tâm'}
                    </span>
                    <span className="font-bold text-primary-dark max-sm:col-start-2">
                      {status || (x.openingDate ? 'Khai giảng' : 'Đang nhận hồ sơ')}
                      {x.openingDate && ` ${vnDate(x.openingDate)}`}
                    </span>
                  </div>
                );
              })}
            </div>
            {activeClasses.length > 0 && (
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                {[...activeClasses.filter((item) => item.tuition_fee), ...activeClasses.filter((item) => !item.tuition_fee)].slice(0, 3).map((item) => (
                  <div
                    key={item.code}
                    className="rounded-xl border-l-[5px] border-l-primary bg-white px-3.5 py-2 text-foreground"
                  >
                    <small className="block text-xs text-muted-foreground">
                      Học phí {String(item.short_label || item.name || item.code).replace(/^Hạng\s+/i, 'hạng ')}
                    </small>
                    <b className="text-[21px] text-primary-dark">
                      {item.tuition_fee ? `${item.tuition_fee.toLocaleString('vi-VN')}đ` : 'Liên hệ'}
                    </b>
                  </div>
                ))}
              </div>
            )}
            {!compact && (
              <div className="mt-[18px] flex flex-wrap gap-2.5">
                <Link
                  to={appRoutes.admissions}
                  className="rounded-[10px] bg-primary px-[18px] py-3 text-[15px] font-bold text-white no-underline shadow-[0_6px_18px_rgba(227,30,36,0.4)] hover:bg-primary-dark"
                >
                  Nộp hồ sơ online
                </Link>
                <Link
                  to={appRoutes.admissionsLookup}
                  className="rounded-[10px] bg-white px-[18px] py-3 text-[15px] font-bold text-primary-dark no-underline"
                >
                  Tra cứu hồ sơ
                </Link>
              </div>
            )}
            <div className="mt-2.5 text-[12.5px] text-primary-soft">
              {admissionPhones && <>Phòng tuyển sinh {admissionPhones}</>}
            </div>
          </div>
          <div className="flex w-full max-w-[420px] flex-col gap-3 justify-self-end max-[900px]:justify-self-start">
            {side === 'photos' ? (centerAsset('san') ? <LacPhotos /> : null) : side}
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
      <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-primary text-[12.5px] font-bold text-white">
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
              ? 'text-foreground'
              : i === nowIdx
                ? 'font-bold text-primary'
                : 'text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'absolute left-0 top-1 grid h-6 w-6 place-items-center rounded-full text-xs',
              done
                ? 'bg-success text-white'
                : i === nowIdx
                  ? 'bg-primary text-white'
                  : 'bg-muted',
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
  const query = usePublicAdmissionCatalog();
  const catalog = query.data?.data;
  const center = catalog?.center as Record<string, unknown> | undefined;
  const centerName = typeof center?.center_name === 'string' && center.center_name.trim()
    ? center.center_name
    : typeof center?.name === 'string' ? center.name : '';
  return (
    <footer className="flex flex-wrap gap-[18px] bg-[#0F2A47] px-[22px] py-3.5 text-[12.5px] text-primary-soft">
      <span>
        Thiết kế: <b className="text-white">Thầy Thành CN</b> ·{' '}
        <a href="tel:0916668839" className="text-white">
          0916.66.88.39
        </a>
      </span>
      <span>
        <b className="text-white">{centerName || (!catalog && query.isError ? 'Trung tâm Đào tạo và Sát hạch lái xe' : '')}</b>
      </span>
      {typeof center?.address === 'string' && center.address && <span>{center.address}</span>}
      {typeof center?.hotline_primary === 'string' && center.hotline_primary && <span>{center.hotline_primary}</span>}
      <span>Dữ liệu lưu trên máy chủ của trung tâm.</span>
    </footer>
  );
}
