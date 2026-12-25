import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Command,
  CornerDownLeft,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useActionProgress } from '@/lib/action-progress';
import { usePublicAdmissionCatalog } from '@/api/admissions';
import { appRoutes } from '@/configs/app-routes';
import { CenterLogo } from '@/components/shared/v10-landing';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { organizeAdminNavigation, normalizeNavigationText } from './navigation-presentation';
import './admin-shell.css';

export type AdminNavItem = {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  count?: number;
};

type Props = {
  groups: { title: string; items: AdminNavItem[] }[];
  home: string;
  title: string;
  group: string;
  preview?: boolean;
  showPublicLink?: boolean;
  preserveMenuOrder?: boolean;
  identity?: { name: string; role: string };
  actions?: ReactNode;
  signOut?: ReactNode;
  children: ReactNode;
};

export function AdminShell({
  groups,
  home,
  title,
  group,
  preview,
  showPublicLink = true,
  preserveMenuOrder = false,
  identity,
  actions,
  signOut,
  children,
}: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdIndex, setCmdIndex] = useState(0);
  const cmdInputRef = useRef<HTMLInputElement>(null);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('dtlx360:sidebar:v4') === 'collapsed';
    } catch {
      return false;
    }
  });
  const activeActions = useActionProgress();
  const catalog = usePublicAdmissionCatalog(!preview);
  const center = preview ? undefined : catalog.data?.data.center;
  const centerName = typeof center?.center_name === 'string' && center.center_name || typeof center?.name === 'string' && center.name || 'Trung tâm Đào tạo và Sát hạch lái xe';
  const centerAddress = typeof center?.address === 'string' ? center.address : '';
  const centerPhone = typeof center?.hotline_primary === 'string' ? center.hotline_primary : '';

  useEffect(() => {
    try {
      localStorage.setItem('dtlx360:sidebar:v4', collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* storage unavailable */
    }
  }, [collapsed]);

  const [navQuery, setNavQuery] = useState('');
  const normalizedQuery = normalizeNavigationText(navQuery.trim());
  const organizedGroups = useMemo(() => preserveMenuOrder ? groups : organizeAdminNavigation(groups), [groups, preserveMenuOrder]);

  const visibleGroups = useMemo(
    () =>
      organizedGroups
        .map((g) => ({
          ...g,
          items: g.items.filter((item) =>
            normalizeNavigationText(g.title + ' ' + item.label).includes(normalizedQuery),
          ),
        }))
        .filter((g) => g.items.length > 0),
    [organizedGroups, normalizedQuery],
  );

  const commandItems = useMemo(() => {
    const q = normalizeNavigationText(cmdQuery.trim());
    return organizedGroups
      .flatMap((g) => g.items.map((item) => ({ ...item, groupTitle: g.title })))
      .filter((item) => !q || normalizeNavigationText(item.groupTitle + ' ' + item.label).includes(q));
  }, [organizedGroups, cmdQuery]);

  useEffect(() => {
    setCmdIndex(0);
  }, [cmdQuery, cmdOpen]);

  useEffect(() => {
    if (cmdOpen) {
      requestAnimationFrame(() => cmdInputRef.current?.focus());
    } else {
      setCmdQuery('');
    }
  }, [cmdOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if (event.key === 'Escape') {
        if (cmdOpen) {
          setCmdOpen(false);
          return;
        }
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen]);

  return (
    <div className={cn('ops-shell', collapsed && 'ops-shell-collapsed')}>
      <header className="ops-topbar">
        <div className="ops-top-left">
          <button
            type="button"
            className="ops-icon-button ops-mobile-toggle"
            aria-label="Mở menu"
            aria-expanded={open}
            aria-controls="ops-navigation"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </button>
          <button
            type="button"
            className="ops-icon-button ops-collapse-toggle"
            aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            aria-expanded={!collapsed}
            aria-controls="ops-navigation"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <Link to={home} className="ops-brand-link ops-header-brand" aria-label="DTLX360 - Tổng quan" onClick={() => setOpen(false)}>
            <span className="ops-brand-mark"><CenterLogo alt="" width={44} height={44} /></span>
            <span><strong>DTLX 360</strong><small>{centerName}</small></span>
          </Link>
          <nav aria-label="Đường dẫn" className="ops-breadcrumb">
            <span className="ops-breadcrumb-group">{group}</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </nav>
        </div>

        <div className="ops-top-actions">
          <button
            type="button"
            className="ops-cmd-trigger"
            aria-label="Mở bảng lệnh nhanh"
            onClick={() => setCmdOpen(true)}
          >
            <Search size={14} />
            <span>Chuyển nhanh...</span>
            <kbd>
              <Command size={11} />K
            </kbd>
          </button>

          {!preview && activeActions > 0 && (
            <span className="ui-action-progress" role="status">
              <span className="ui-action-spinner" />
              Đang xử lý {activeActions > 1 ? '(' + activeActions + ')' : ''}
            </span>
          )}

          {preview && (
            <span className="ops-preview-indicator">
              <Sparkles size={12} />
              Bản xem thử
            </span>
          )}
          {!actions && identity && <span className="ops-user-chip" title={identity.name}>{identity.role}</span>}
          {actions}
          {!preview && signOut && (
            <Button asChild variant="outline" className="shrink-0 whitespace-nowrap">
              <Link to={appRoutes.changePassword}>Đổi mật khẩu</Link>
            </Button>
          )}
          {signOut}
        </div>
      </header>
      <aside id="ops-navigation" className={cn('ops-sidebar', open && 'ops-sidebar-open')}>
        <button type="button" className="ops-mobile-close" aria-label="Đóng menu" onClick={() => setOpen(false)}><X size={20} /></button>
        <div className="ops-nav-filter">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Tìm chức năng"
            placeholder="Tìm phân hệ..."
            value={navQuery}
            onChange={(event) => setNavQuery(event.target.value)}
          />
          {navQuery ? (
            <button
              type="button"
              className="ops-nav-clear"
              aria-label="Xoá tìm kiếm phân hệ"
              onClick={() => setNavQuery('')}
            >
              <X size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="ops-nav-kbd"
              title="Mở bảng lệnh nhanh (Ctrl+K)"
              onClick={() => setCmdOpen(true)}
            >
              ⌘K
            </button>
          )}
        </div>

        <div className="ops-nav-scroll">
          {visibleGroups.length > 0 ? (
            visibleGroups.map((g) => (
              <nav key={g.items[0]?.id ?? g.title} aria-label={g.title} className="ops-nav-group">
                <p>{g.title}</p>
                {g.items.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    end
                    onClick={() => setOpen(false)}
                    title={item.label}
                    className={({ isActive }) => cn('ops-nav-link', isActive && 'ops-nav-active')}
                  >
                    <span className="ops-nav-icon">
                      <item.icon size={17} strokeWidth={1.9} />
                    </span>
                    <span>{item.label}</span>
                    {!!item.count && <b className="ops-nav-count">{item.count}</b>}
                  </NavLink>
                ))}
              </nav>
            ))
          ) : (
            <p className="ops-nav-empty">Không có phân hệ khớp từ khoá.</p>
          )}
        </div>

        <div className="ops-sidebar-bottom">
          {showPublicLink && <Link to="/practice" className="ops-public-link" title="Trang học viên">
            <span className="ops-public-link-icon">
              <ArrowUpRight size={16} />
            </span>
            <span>Cổng ôn luyện học viên</span>
          </Link>}
          {!preview && (
            <div className="ops-side-caption">
              <span className="ops-side-pulse" aria-hidden="true" />
              <span>Hệ thống điều hành trung tâm</span>
            </div>
          )}
        </div>
      </aside>

      {open && (
        <button
          type="button"
          className="ops-backdrop"
          aria-label="Đóng menu"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="ops-workspace">
        <main className="ops-main">{children}</main>
        <footer className="ops-footer">
          <span>Thiết kế: <strong>Thầy Thành CN</strong> · <a href="tel:0916668839" className="text-white">0916.66.88.39</a></span>
          <strong>{centerName}</strong>
          <span>{centerAddress}</span>
          <span>{centerPhone}</span>
          <span>{preview
            ? 'Bản chạy thử – dữ liệu minh hoạ đã ẩn danh, lưu trong trình duyệt này.'
            : 'Dữ liệu lưu trên máy chủ của trung tâm.'}</span>
        </footer>
      </div>

      {cmdOpen && (
        <div
          className="ops-cmd-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Bảng lệnh chuyển nhanh phân hệ"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
        >
          <div className="ops-cmd-modal">
            <div className="ops-cmd-head">
              <Search size={18} className="ops-cmd-search-icon" />
              <input
                ref={cmdInputRef}
                type="search"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCmdIndex((i) => (commandItems.length ? (i + 1) % commandItems.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCmdIndex((i) =>
                      commandItems.length ? (i - 1 + commandItems.length) % commandItems.length : 0,
                    );
                  } else if (e.key === 'Enter' && commandItems[cmdIndex]) {
                    e.preventDefault();
                    const target = commandItems[cmdIndex];
                    setCmdOpen(false);
                    setOpen(false);
                    navigate(target.to);
                  }
                }}
                placeholder="Nhập tên phân hệ, nghiệp vụ hoặc nhóm quản trị..."
                aria-label="Tìm phân hệ nhanh"
              />
              <button
                type="button"
                className="ops-cmd-esc"
                onClick={() => setCmdOpen(false)}
                aria-label="Đóng bảng lệnh"
              >
                ESC
              </button>
            </div>
            <div className="ops-cmd-list" role="listbox" aria-label="Kết quả phân hệ">
              {commandItems.length > 0 ? (
                commandItems.map((item, idx) => {
                  const activeRoute = location.pathname === item.to;
                  const focused = idx === cmdIndex;
                  return (
                    <button
                      key={item.groupTitle + ':' + item.id}
                      type="button"
                      role="option"
                      aria-selected={focused}
                      className={cn(
                        'ops-cmd-item',
                        focused && 'ops-cmd-item-focused',
                        activeRoute && 'ops-cmd-item-current',
                      )}
                      onMouseEnter={() => setCmdIndex(idx)}
                      onClick={() => {
                        setCmdOpen(false);
                        setOpen(false);
                        navigate(item.to);
                      }}
                    >
                      <span className="ops-cmd-item-icon">
                        <item.icon size={17} />
                      </span>
                      <span className="ops-cmd-item-copy">
                        <strong>{item.label}</strong>
                        <small>{item.groupTitle}</small>
                      </span>
                      {!!item.count && <b className="ops-cmd-item-badge">{item.count}</b>}
                      {activeRoute ? (
                        <span className="ops-cmd-current-tag">Đang mở</span>
                      ) : (
                        <ArrowRight size={15} className="ops-cmd-item-arrow" />
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="ops-cmd-empty">
                  Không tìm thấy phân hệ phù hợp với &ldquo;{cmdQuery}&rdquo;
                </div>
              )}
            </div>
            <div className="ops-cmd-foot">
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> Di chuyển
              </span>
              <span>
                <kbd>
                  <CornerDownLeft size={11} />
                </kbd>{' '}
                Mở phân hệ
              </span>
              <span>
                <kbd>ESC</kbd> Đóng
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
