import { useListOnlineAdmissions } from '@/api/admissions';
import { useGetResourceAlerts, useListStudentAlerts } from '@/api/endpoints/alerts/alerts';
import { useListFinancialAlerts, useListVouchers } from '@/api/endpoints/finance/finance';
import { useGetInvestorOverview } from '@/api/endpoints/investors/investors';
import type { User } from '@/api/models';
import { useOrgMetaData } from '@/auth/org-meta';
import { hasPermission, isAggregateOnlyRole, isEntityScopedRole, isReadOnlyRole } from '@/auth/permissions';

type Options = {
  enabled: boolean;
  user?: User | null;
  permissions: ReadonlySet<string>;
  listed: (route: string) => boolean;
};

export function useLiveSidebarCounts({ enabled, user, permissions, listed }: Options) {
  const current = useOrgMetaData(enabled)?.current_user;
  const scope = current?.role === user?.role ? current?.data_scope : undefined;
  const currentPermissions = current?.role === user?.role ? current?.permissions : undefined;
  const can = (permission: string) => currentPermissions
    ? currentPermissions.includes(permission)
    : hasPermission(permissions, permission);
  const aggregate = scope?.aggregate_only ?? isAggregateOnlyRole(user?.role);
  const entityScoped = scope ? !!scope.kind : isEntityScopedRole(user?.role);
  const unscopedStaff = !aggregate && !entityScoped;
  const canAlerts = enabled && !entityScoped && can('alert:read');
  const overviewListed = listed('overview') || listed('my-center');
  const studentOn = canAlerts && unscopedStaff && can('student:read') &&
    (overviewListed || listed('alerts'));
  const resourceOn = canAlerts && overviewListed &&
    scope?.campus !== 'ASSIGNED' && scope?.campus !== 'UNASSIGNED';
  const admissionOn = enabled && unscopedStaff &&
    scope?.campus !== 'UNASSIGNED' &&
    can('admission:read') && listed('online-admissions');
  const financeAlertsOn = enabled && !entityScoped && can('finance:read') && can('finance:hub') &&
    listed('finance-alerts');
  const voucherOn = enabled && listed('vouchers') && can('finance:read') && !entityScoped &&
    !isReadOnlyRole(user?.role) && (can('finance:approve') || can('owner:approve_large'));
  const investorId = user?.role === 'INVESTOR' ? scope?.investor_id ?? user.linked_entity_id ?? '' : '';
  const investorOn = enabled && !!investorId && can('investor:read') && listed('my-group');

  const student = useListStudentAlerts(undefined, { query: { enabled: studentOn } });
  const resource = useGetResourceAlerts({ query: { enabled: resourceOn } });
  const admission = useListOnlineAdmissions({ per_page: 1 }, admissionOn);
  const finance = useListFinancialAlerts({ query: { enabled: financeAlertsOn } });
  const vouchers = useListVouchers({ approvable: 'true', per_page: 1 }, {
    query: { enabled: voucherOn },
  });
  const investor = useGetInvestorOverview(investorId, { query: { enabled: investorOn } });

  const dossiers = studentOn ? student.data?.data : undefined;
  const urgent = Object.values(dossiers?.groups ?? {}).reduce(
    (total, rows) => total + (rows?.filter((row) => row.severity === 'GAP').length ?? 0), 0,
  );
  const resourceCounts = resourceOn ? resource.data?.data?.counts : undefined;
  const resourceTasks = Object.entries(resourceCounts ?? {}).reduce(
    (total, [key, value]) => total + (key.startsWith('vehicle_maintenance_') ? 0 : value), 0,
  );
  const dossierTasks = Object.values(dossiers?.summary ?? {}).reduce((total, value) => total + value, 0);
  const voucherTotal = voucherOn ? vouchers.data?.meta?.total : undefined;
  const group = investorOn ? investor.data?.data : undefined;

  return {
    overview: dossierTasks + resourceTasks,
    'my-group': (group?.alerts_expiring_vehicles ?? 0) + (group?.alerts_expiring_certs ?? 0),
    alerts: urgent,
    'online-admissions': admissionOn ? admission.data?.data?.summary.pending ?? 0 : 0,
    vouchers: typeof voucherTotal === 'number' ? voucherTotal : 0,
    'finance-alerts': financeAlertsOn ? finance.data?.data?.length ?? 0 : 0,
  } satisfies Record<string, number>;
}
