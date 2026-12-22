import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  FileText,
  LockKeyhole,
  LogIn,
  ArrowLeftRight,
  Search,
  Landmark,
  Building2,
  GraduationCap,
  FolderOpen,
  Wallet,
  Headset,
  CarFront,
  UsersRound,
  Handshake,
  BookOpen,
  UserRound,
  ShieldCheck,
  School,
  UserCog,
  NotebookPen,
  ClipboardCheck,
  ClipboardList,
  Stamp,
  type LucideIcon,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AdminShell, type AdminNavItem } from '@/components/layout/AdminShell';
import { adminNavigationIcons } from '@/components/layout/admin-navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { normalizeNavigationText } from '@/components/layout/navigation-presentation';
import RoleWorkflowView from '@/components/features/admin/RoleWorkflowView';
import { appRoutes } from '@/configs/app-routes';
import RolePreviewScreen from './RolePreviewScreen';
import {
  PREVIEW_ROLES,
  findPreviewPage,
  isPreviewRole,
  previewGroups,
  previewHome,
  roleActiveInModel,
  roleDefinition,
  rolePreviewPath,
  type OrgModelKind,
  type PreviewRole,
} from './role-preview-model';
import { ORG_MODEL_LABELS } from '@/auth/org-meta';

const roleIcons: Record<PreviewRole, LucideIcon> = {
  BOARD_CHAIRMAN: Landmark,
  BOARD_MEMBER: Landmark,
  COMPANY_DIRECTOR: Building2,
  DIRECTOR: Building2,
  TRAINING_DIRECTOR: GraduationCap,
  DOCUMENT_STAFF: FolderOpen,
  ACCOUNTANT: Wallet,
  ADMIN_STAFF: Headset,
  TECHNICIAN: CarFront,
  TEACHER_LEADER: UsersRound,
  INVESTOR: Handshake,
  TEACHER: BookOpen,
  STUDENT: UserRound,
  SYSTEM_ADMIN: ShieldCheck,
  PRINCIPAL: School,
  VICE_PRINCIPAL: UserCog,
  ACADEMIC_DEPARTMENT: NotebookPen,
  INSPECTION_STAFF: ClipboardCheck,
  ADMISSIONS_STAFF: ClipboardList,
  EXAM_STAFF: Stamp,
};
const directoryGroups = [
  { title: 'Quản trị doanh nghiệp', roles: PREVIEW_ROLES.slice(0, 3) },
  { title: 'Điều hành trung tâm', roles: PREVIEW_ROLES.slice(3, 10) },
  { title: 'Cổng cá nhân', roles: PREVIEW_ROLES.slice(10, 13) },
  { title: 'Quản trị hệ thống', roles: PREVIEW_ROLES.slice(13, 14) },
  { title: 'Trung tâm trực thuộc trường', roles: PREVIEW_ROLES.slice(14) },
];

export default function RolePreviewCenter() {
  const { role, page } = useParams();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'available' | 'pending'>('all');
  const [model, setModel] = useState<OrgModelKind>('SCHOOL_ATTACHED');
  const matching = PREVIEW_ROLES.filter((id) => {
    const d = roleDefinition(id);
    const available = !!d.currentRole && roleActiveInModel(id, model);
    return (
      (filter === 'all' || (filter === 'available' ? available : !available)) &&
      normalizeNavigationText(id + ' ' + d.label + ' ' + d.purpose).includes(
        normalizeNavigationText(query.trim()),
      )
    );
  });
  const activeCount = PREVIEW_ROLES.filter(
    (id) => !!roleDefinition(id).currentRole && roleActiveInModel(id, model),
  ).length;
  const pendingCount = PREVIEW_ROLES.length - activeCount;
  if (!import.meta.env.DEV) return null;
  const selected = isPreviewRole(role) ? role : undefined;
  const definition = selected ? roleDefinition(selected) : undefined;
  const active = selected ? findPreviewPage(selected, page ?? previewHome(selected, model), model) : undefined;
  const groups: { title: string; items: AdminNavItem[] }[] = selected
    ? previewGroups(selected, model).map((group) => ({
        title: group.title,
        items: group.pages.map((item) => ({
          id: item.id,
          label: item.label,
          to: rolePreviewPath(selected, item.id),
          icon: adminNavigationIcons[item.id] ?? FileText,
        })),
      }))
    : [];
  groups.unshift({
    title: 'Role Preview Center',
    items: [
      {
        id: 'role-preview',
        label: `Danh sách ${PREVIEW_ROLES.length} vai trò`,
        to: rolePreviewPath(),
        icon: Eye,
      },
    ],
  });
  return (
    <AdminShell
      home={rolePreviewPath()}
      groups={groups}
      title={active?.label ?? 'Chọn vai trò'}
      group="DEV · Role Preview"
      preview
      preserveMenuOrder
      showPublicLink={false}
      identity={{ name: 'Người xem thử', role: definition?.label ?? 'Không đăng nhập' }}
      actions={
        <div className="ops-preview-actions">
          {selected && (
            <>
              <Button variant="outline" asChild>
                <Link to={rolePreviewPath()} aria-label="Đổi vai trò" title="Đổi vai trò">
                  <ArrowLeftRight size={17} />
                  <span>Đổi vai trò</span>
                </Link>
              </Button>
            </>
          )}
          <Button asChild variant="outline">
            <Link to={appRoutes.login} aria-label="Đăng nhập thật" title="Đăng nhập thật">
              <LogIn size={17} />
              <span>Đăng nhập thật</span>
            </Link>
          </Button>
        </div>
      }
    >
      <div className="ops-preview-note ops-preview-disclaimer">
        <LockKeyhole size={16} aria-hidden="true" />
        <p>
          <strong>DEV Preview</strong>
          <span aria-hidden="true"> · </span>Dữ liệu mẫu (mock) · Không đăng nhập, không lưu và
          không gọi API nghiệp vụ.
        </p>
      </div>
      {role && (!selected || !active) ? (
        <div className="rounded-lg border bg-card p-6">
          <h1 className="text-lg font-semibold">Không có màn hình xem thử này</h1>
          <Button className="mt-4" asChild>
            <Link to={rolePreviewPath()}>Về danh sách vai trò</Link>
          </Button>
        </div>
      ) : selected && definition && active ? (
        active.id === 'workspace' ? (
          <RoleWorkflowView
            label={definition.label}
            purpose={definition.purpose}
            steps={definition.steps}
            notice={
              definition.scope + '. Các liên kết bên dưới chỉ mở màn hình tham chiếu trong Preview.'
            }
            renderAction={(item) => {
              const destination = findPreviewPage(selected, item.page, model);
              return destination ? (
                <Link
                  className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  to={rolePreviewPath(selected, destination.id)}
                >
                  Xem màn hình <ArrowRight size={16} />
                </Link>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Nghiệp vụ FE hiện hành ngoài menu HTML
                </span>
              );
            }}
          />
        ) : (
          <RolePreviewScreen key={selected + ':' + active.id} role={selected} page={active} model={model} />
        )
      ) : (
        <section className="space-y-6">
          <header className="ops-page-heading ops-directory-heading">
            <div>
              <p className="ops-eyebrow">DTLX360 / WORKSPACE</p>
              <h1>Không gian làm việc theo vai trò</h1>
              <p>Khám phá chức năng, quy trình và phạm vi nghiệp vụ của từng bộ phận.</p>
            </div>
            <div className="ops-directory-counter">
              <strong>{PREVIEW_ROLES.length}</strong>
              <span>
                vai trò
                <br />
                {activeCount} active · {pendingCount} chờ BE
              </span>
            </div>
          </header>
          <div className="ops-directory-controls">
            <div className="ops-directory-search">
              <Search size={17} />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm vai trò..."
                aria-label="Tìm vai trò"
              />
            </div>
            <div className="ops-view-switch" aria-label="Mô hình tổ chức">
              {(
                [
                  { id: 'INDEPENDENT', label: ORG_MODEL_LABELS.INDEPENDENT },
                  { id: 'SCHOOL_ATTACHED', label: ORG_MODEL_LABELS.SCHOOL_ATTACHED },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={model === item.id}
                  onClick={() => setModel(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="ops-view-switch" aria-label="Lọc vai trò">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'available', label: 'Hiện có' },
                  { id: 'pending', label: 'Chờ BE' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ops-role-directory">
            {directoryGroups.map((group) => {
              const roles = group.roles.filter((id) => matching.includes(id));
              if (!roles.length) return null;
              return (
                <section key={group.title} className="ops-role-group">
                  <header>
                    <h2>{group.title}</h2>
                    <span>{roles.length} vai trò</span>
                  </header>
                  <div className="ops-role-list">
                    {roles.map((id) => {
                      const item = roleDefinition(id);
                      const Icon = roleIcons[id];
                      const pageCount = previewGroups(id, model).reduce((n, g) => n + g.pages.length, 0);
                      const modelActive = roleActiveInModel(id, model);
                      const available = !!item.currentRole && modelActive;
                      return (
                        <Link
                          key={id}
                          className="ops-role-row"
                          to={rolePreviewPath(id, previewHome(id, model))}
                          style={available ? undefined : { opacity: 0.55 }}
                        >
                          <span className="ops-role-icon">
                            <Icon size={21} strokeWidth={1.7} />
                          </span>
                          <div>
                            <h3>{item.label}</h3>
                            <p>{item.purpose}</p>
                          </div>
                          <span className="ops-role-status" data-pending={!available}>
                            {available
                              ? pageCount + ' phân hệ'
                              : !item.currentRole
                                ? 'Chờ BE bổ sung'
                                : 'Chỉ ' +
                                  ORG_MODEL_LABELS[
                                    model === 'INDEPENDENT' ? 'SCHOOL_ATTACHED' : 'INDEPENDENT'
                                  ]}
                          </span>
                          <ArrowRight className="ops-role-arrow" size={18} />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          {!matching.length && <p className="ops-empty-state">Không tìm thấy vai trò phù hợp.</p>}
          <p className="text-xs text-muted-foreground">
            COMPANY_DIRECTOR là vai trò đề xuất chờ BE; OWNER chỉ active trong mô hình Trung tâm
            độc lập và không nằm trong Preview. Vai trò mờ = không active trong mô hình đã chọn.
          </p>
        </section>
      )}
    </AdminShell>
  );
}