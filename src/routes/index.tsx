import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import AuthGuard from '@/auth/AuthGuard';
import GuestGuard from '@/auth/GuestGuard';
import { Loading } from '@/components/shared/Feedback';
import ErrorPage from '@/pages/errors/ErrorPage';
import { RouteSeo } from '@/components/shared/RouteSeo';
import { appConfig } from '@/configs/base';
import {
  WORKSPACE_PAGE_SLUGS,
  adminPagePath,
  appRoutes,
  canPreviewAdmin,
} from '@/configs/app-routes';

const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const ChangePasswordPage = lazy(() => import('@/pages/auth/ChangePasswordPage'));
const TrainingAdmin = lazy(() => import('@/components/features/training/TrainingPreview'));
// Keep the preview bundle out of production and never mount live auth/API pages here.
const RolePreviewCenter = import.meta.env.DEV
  ? lazy(() => import('@/components/features/role-preview/RolePreviewCenter'))
  : null;
const ComponentShowcase = import.meta.env.DEV
  ? lazy(() => import('@/components/features/role-preview/ComponentShowcase'))
  : null;
const PracticePage = lazy(() => import('@/components/features/practice/PracticePage'));
const AdmissionsPage = lazy(() => import('@/components/features/admissions/AdmissionsPage'));

function PublicHomeRoute() {
  const { hash } = useLocation();
  const normalizedHash = hash.toLowerCase();
  if (normalizedHash === '#dangky') {
    return <Navigate to={appRoutes.admissions} replace />;
  }
  if (normalizedHash === '#tracuu') {
    return <Navigate to={appRoutes.admissionsLookup} replace />;
  }
  return <GuestGuard />;
}

function LegacyIndexRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: appRoutes.home, search, hash }} replace />;
}

function LegacyWorkspaceRedirect({ demoMode = false }: { demoMode?: boolean }) {
  const { page } = useParams();
  const { search } = useLocation();
  return <Navigate to={adminPagePath(page, demoMode) + search} replace />;
}

function LegacyRolePreviewRedirect() {
  const { role, page } = useParams();
  const suffix = [role, page].filter(Boolean).join('/');
  return (
    <Navigate
      to={suffix ? `${appRoutes.rolePreview}/${suffix}` : appRoutes.rolePreview}
      replace
    />
  );
}

export function violationsLocation({ search, hash }: Pick<Location, 'search' | 'hash'>) {
  const params = new URLSearchParams(search);
  params.set('group', 'c08_violations');
  return { pathname: adminPagePath('alerts'), search: params.toString(), hash };
}

function ViolationsRedirect() {
  return <Navigate replace to={violationsLocation(useLocation())} />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <RouteSeo />
      <Suspense fallback={<Loading />}>
        <Routes>
          {/* Legacy /admin/* and /preview/* compatibility redirects */}
          <Route path="/admin/login" element={<Navigate to={appRoutes.login} replace />} />
          <Route
            path="/admin/change-password"
            element={<Navigate to={appRoutes.changePassword} replace />}
          />
          <Route path="/admin/demo/:page?" element={<LegacyWorkspaceRedirect demoMode />} />
          <Route
            path="/admin/role-preview/:role?/:page?"
            element={<LegacyRolePreviewRedirect />}
          />
          <Route
            path="/admin/component-showcase"
            element={<Navigate to={appRoutes.componentShowcase} replace />}
          />
          <Route path="/admin" element={<LegacyWorkspaceRedirect />} />
          <Route path="/admin/:page" element={<LegacyWorkspaceRedirect />} />
          <Route path="/preview" element={<LegacyWorkspaceRedirect />} />
          <Route path="/preview/:page" element={<LegacyWorkspaceRedirect />} />

          <Route path={appRoutes.home} element={<PublicHomeRoute />}>
            <Route index element={<LoginPage />} />
          </Route>
          <Route path="/index.html" element={<LegacyIndexRedirect />} />

          {/* Unified Login Portal (all 12 roles) */}
          <Route element={<GuestGuard />}>
            <Route path={appRoutes.login} element={<LoginPage />} />
          </Route>

          {/* Sandbox Demo & DEV Role Preview */}
          <Route
            path="/demo/:page?"
            element={
              canPreviewAdmin(!!appConfig.apiBaseUrl, appConfig.adminDemo) ? (
                <TrainingAdmin demoMode />
              ) : (
                <Navigate to={appRoutes.admin} replace />
              )
            }
          />
          <Route
            path="/role-preview/:role?/:page?"
            element={RolePreviewCenter ? <RolePreviewCenter /> : <ErrorPage code={404} />}
          />
          <Route
            path={appRoutes.componentShowcase}
            element={ComponentShowcase ? <ComponentShowcase /> : <ErrorPage code={404} />}
          />

          {/* Authenticated Role Workspaces (root-level paths without /admin/) */}
          <Route element={<AuthGuard />}>
            <Route path={appRoutes.changePassword} element={<ChangePasswordPage />} />
            {[...WORKSPACE_PAGE_SLUGS].map((slug) => (
              <Route key={slug} path={`/${slug}`} element={slug === 'violations' ? <ViolationsRedirect /> : <TrainingAdmin pageSlug={slug} />} />
            ))}
          </Route>

          {/* Public Admissions & Online Enrollment Portal */}
          <Route path={appRoutes.admissions} element={<AdmissionsPage initialTab="apply" />} />
          <Route
            path={appRoutes.admissionsLookup}
            element={<AdmissionsPage initialTab="lookup" />}
          />
          <Route path="/tra-cuu" element={<Navigate to={appRoutes.admissionsLookup} replace />} />
          <Route path="/tracuu" element={<Navigate to={appRoutes.admissionsLookup} replace />} />
          <Route path="/dang-ky" element={<Navigate to={appRoutes.admissions} replace />} />
          <Route path="/dangky" element={<Navigate to={appRoutes.admissions} replace />} />

          {/* Public Driving Theory Practice Portal */}
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/403" element={<ErrorPage code={403} />} />
          <Route path="/500" element={<ErrorPage code={500} />} />
          <Route path="*" element={<ErrorPage code={404} />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
