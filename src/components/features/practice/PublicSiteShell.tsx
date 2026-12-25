import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  IdCard,
  LayoutGrid,
  LibraryBig,
  Lightbulb,
  LogIn,
  LogOut,
  Menu,
  Route,
  Settings2,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { appRoutes } from '@/configs/app-routes';
import { CenterLogo } from '@/components/shared/v10-landing';
import { cn } from '@/lib/utils';
import type { Profile } from './learner-storage';
import type { License } from './v16j-domain';
import './practice.css';

export type PracticeNavMode =
  | 'home'
  | 'study'
  | 'exam'
  | 'practical'
  | 'licenses'
  | 'subjects'
  | 'tips'
  | 'history';

export const PUBLIC_NAV_ITEMS = [
  { id: 'home', label: 'Trang chủ', icon: LayoutGrid },
  { id: 'study', label: 'Lý thuyết', icon: BookOpen },
  { id: 'exam', label: 'Thi thử', icon: ClipboardList },
  { id: 'practical', label: 'Thực hành', icon: Route },
  { id: 'licenses', label: 'Hạng GPLX', icon: IdCard },
  { id: 'subjects', label: 'Hướng dẫn môn học', icon: LibraryBig },
  { id: 'tips', label: 'Mẹo học', icon: Lightbulb },
  { id: 'history', label: 'Tiến độ', icon: ChartNoAxesColumnIncreasing },
] as const;

interface PublicSiteShellProps {
  activeMode: PracticeNavMode | 'admissions';
  running?: boolean;
  profile: Profile;
  defaultKind?: License;
  onEnterProfile: (p: Profile) => void;
  onLogoutProfile: () => void;
  onNavigateMode: (mode: PracticeNavMode) => void;
  onResetAdmissions?: () => void;
  dataSupportSlot?: ReactNode;
  shellClassName?: string;
  mainClassName?: string;
  children: ReactNode;
}

export function PublicSiteShell({
  activeMode,
  running = false,
  profile,
  onLogoutProfile,
  onNavigateMode,
  onResetAdmissions,
  dataSupportSlot,
  shellClassName,
  mainClassName,
  children,
}: PublicSiteShellProps) {
  const navigate = useNavigate();
  const guest = !profile.phone;
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [moreMenu, setMoreMenu] = useState(false);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenu(false);
        setMoreMenu(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  function handleNavigateMode(next: PracticeNavMode) {
    if (running && next !== 'exam') return;
    setMobileMenu(false);
    setMoreMenu(false);
    onNavigateMode(next);
  }

  function handleNavigateAdmissions() {
    if (running) return;
    setMobileMenu(false);
    setMoreMenu(false);
    if (activeMode === 'admissions') {
      onResetAdmissions?.();
    }
    navigate(appRoutes.admissions);
  }

  return (
    <div className={cn('practice-shell public-learning', shellClassName)}>
      <header className="site-header">
        <div className="site-header-inner">
          <button
            type="button"
            className="site-brand"
            disabled={running}
            onClick={() => handleNavigateMode('home')}
            aria-label="DTLX360 - Trang chủ"
          >
            <span className="site-brand-mark site-brand-logo">
              <CenterLogo alt="" width={48} height={48} />
            </span>
            <span>
              <strong>
                DTLX<span>360</span>
              </strong>
              <small>HỌC LÁI XE TRỰC TUYẾN</small>
            </span>
          </button>

          <nav className="site-nav" aria-label="Điều hướng chính">
            {PUBLIC_NAV_ITEMS.filter((n) =>
              ['home', 'study', 'exam', 'practical', 'licenses'].includes(n.id),
            ).map((n) => (
              <button
                key={n.id}
                type="button"
                disabled={running && n.id !== 'exam'}
                aria-current={activeMode === n.id ? 'page' : undefined}
                onClick={() => handleNavigateMode(n.id)}
              >
                {n.label}
              </button>
            ))}
            <div className="site-more">
              <button
                type="button"
                disabled={running}
                aria-expanded={moreMenu}
                onClick={() => setMoreMenu((v) => !v)}
                className={cn(
                  ['subjects', 'tips', 'history'].includes(activeMode) && 'is-selected',
                )}
              >
                Tài liệu <ChevronDown size={15} />
              </button>
              {moreMenu && (
                <div className="site-more-menu">
                  {PUBLIC_NAV_ITEMS.filter((n) =>
                    ['subjects', 'tips', 'history'].includes(n.id),
                  ).map((n) => (
                    <button key={n.id} type="button" onClick={() => handleNavigateMode(n.id)}>
                      <n.icon size={18} />
                      {n.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={running}
              aria-current={activeMode === 'admissions' ? 'page' : undefined}
              onClick={handleNavigateAdmissions}
            >
              Tuyển sinh
            </button>
          </nav>

          <div className="site-account">
            <span className="site-account-name">{!guest && profile.name}</span>
            <button
              type="button"
              className="site-login"
              disabled={running}
              onClick={() => {
                setMobileMenu(false);
                setMoreMenu(false);
                if (guest) navigate(appRoutes.login);
                else setLogoutOpen(true);
              }}
            >
              {guest ? <LogIn size={17} /> : <LogOut size={17} />}
              <span>{guest ? 'Đăng nhập' : 'Đăng xuất'}</span>
            </button>
            <button
              type="button"
              className="site-menu-toggle"
              aria-label={mobileMenu ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu((v) => !v)}
            >
              {mobileMenu ? <X size={23} /> : <Menu size={23} />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <nav className="site-mobile-menu" aria-label="Điều hướng trên điện thoại">
            {PUBLIC_NAV_ITEMS.map((n) => (
              <button
                key={n.id}
                type="button"
                disabled={running && n.id !== 'exam'}
                aria-current={activeMode === n.id ? 'page' : undefined}
                onClick={() => handleNavigateMode(n.id)}
              >
                <n.icon size={19} />
                {n.label}
                <ChevronRight size={16} />
              </button>
            ))}
            <button
              type="button"
              disabled={running}
              aria-current={activeMode === 'admissions' ? 'page' : undefined}
              onClick={handleNavigateAdmissions}
            >
              <GraduationCap size={19} />
              Tuyển sinh
              <ChevronRight size={16} />
            </button>
          </nav>
        )}
      </header>

      <main className={cn('site-main', mainClassName)}>{children}</main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="site-footer-brand">
            <div className="site-footer-wordmark">
              <CenterLogo alt="" width={52} height={52} />
              <strong>DTLX360</strong>
            </div>
            <p>Ôn tập lý thuyết, thi thử và thực hành lái xe.</p>
            <small>Tiến độ bộ 600 câu được lưu trên trình duyệt này.</small>
          </div>

          <div className="site-footer-links">
            <strong>Học tập</strong>
            {PUBLIC_NAV_ITEMS.filter((n) =>
              ['study', 'exam', 'practical', 'history'].includes(n.id),
            ).map((n) => (
              <button
                key={n.id}
                type="button"
                disabled={running && n.id !== 'exam'}
                onClick={() => handleNavigateMode(n.id)}
              >
                {n.label}
              </button>
            ))}
          </div>

          <div className="site-footer-links">
            <strong>Tài liệu</strong>
            {PUBLIC_NAV_ITEMS.filter((n) => ['licenses', 'subjects', 'tips'].includes(n.id)).map(
              (n) => (
                <button
                  key={n.id}
                  type="button"
                  disabled={running}
                  onClick={() => handleNavigateMode(n.id)}
                >
                  {n.label}
                </button>
              ),
            )}
            {!running && <Link to={appRoutes.admissions}>Đăng ký tuyển sinh</Link>}
            {!running && <Link to={appRoutes.admissionsLookup}>Tra cứu hồ sơ</Link>}
            {!running && <Link to="/login">Đăng nhập hệ thống</Link>}
          </div>

          <div className="site-footer-links">
            <strong>Hỗ trợ dữ liệu</strong>
            {dataSupportSlot ?? (
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-1.5">
                  <Settings2 size={16} />
                  Ngân hàng câu hỏi
                </summary>
                <div className="mt-2 space-y-2 rounded-lg border border-white/20 p-3">
                  <p>600 câu · 60 điểm liệt</p>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    onClick={() => handleNavigateMode('study')}
                  >
                    Mở bộ câu hỏi
                  </button>
                </div>
              </details>
            )}
            {!running && !guest && (
              <button type="button" onClick={() => setLogoutOpen(true)}>
                Đổi học viên
              </button>
            )}
          </div>
        </div>
        <div className="site-footer-bottom">DTLX360 · Nền tảng học lái xe</div>
      </footer>

      <ConfirmDialog
        open={logoutOpen && !running}
        onOpenChange={setLogoutOpen}
        title="Về chế độ khách?"
        description="Tiến độ của hồ sơ học viên vẫn được giữ trên trình duyệt này. Bạn sẽ tiếp tục với tiến độ riêng của khách."
        onConfirm={() => {
          setLogoutOpen(false);
          onLogoutProfile();
        }}
      />
    </div>
  );
}
