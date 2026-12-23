import { lazy } from 'react';

// Real (API-backed) pages are code-split per module so the admin shell
// doesn't ship every screen in one chunk (BC-07 §14 — bundle 538 kB
// trước tách). Mock/demo pages stay static: demo needs them upfront.
export const AlertsPage = lazy(() => import('@/components/features/admin/AlertsPage'));
export const AllocationPage = lazy(() => import('@/components/features/admin/AllocationPage'));
export const CoursesPage = lazy(() => import('@/components/features/admin/courses/CoursesPage'));
export const InvestorsPage = lazy(() => import('@/components/features/admin/InvestorsPage'));
export const InstructorsPage = lazy(() => import('@/components/features/admin/InstructorsPage'));
export const SettingsPage = lazy(() => import('@/components/features/admin/settings/SettingsPage'));
export const StudentsPage = lazy(() => import('@/components/features/admin/students/StudentsPage'));
export const SchedulesPage = lazy(() => import('@/components/features/admin/scheduling/SchedulesPage'));
export const UsersPage = lazy(() => import('@/components/features/admin/UsersPage'));
export const VehiclesPage = lazy(() => import('@/components/features/admin/VehiclesPage'));
export const AuditLogPage = lazy(() =>
  import('@/components/features/admin/operations/audit/AuditLogPage').then((m) => ({ default: m.AuditLogPage })),
);
export const InspectionsPage = lazy(() =>
  import('@/components/features/admin/operations/inspections/InspectionsPage').then((m) => ({ default: m.InspectionsPage })),
);
export const ExamSessionsPage = lazy(() =>
  import('@/components/features/admin/examination/ExamSessionsPage').then((m) => ({
    default: m.ExamSessionsPage,
  })),
);
export const CertificatesPage = lazy(() =>
  import('@/components/features/admin/graduation/certificates/CertificatesPage').then((m) => ({
    default: m.CertificatesPage,
  })),
);
export const GraduationEligibilityPage = lazy(() =>
  import('@/components/features/admin/graduation/GraduationEligibilityPage').then((m) => ({
    default: m.GraduationEligibilityPage,
  })),
);
export const GraduationResultsPage = lazy(() =>
  import('@/components/features/admin/graduation/GraduationResultsPage').then((m) => ({
    default: m.GraduationResultsPage,
  })),
);
export const Report2Page = lazy(() =>
  import('@/components/features/admin/graduation/report2/Report2Page').then((m) => ({
    default: m.Report2Page,
  })),
);
export const WorkflowPage = lazy(() =>
  import('@/components/features/admin/WorkflowPage').then((m) => ({
    default: m.WorkflowPage,
  })),
);
export const InvoicesPage = lazy(() =>
  import('@/components/features/admin/finance/invoices/InvoicesPage').then((m) => ({
    default: m.InvoicesPage,
  })),
);
export const SubmissionsPage = lazy(() =>
  import('@/components/features/admin/finance/submissions/SubmissionsPage').then((m) => ({
    default: m.SubmissionsPage,
  })),
);
export const YardBookingsPage = lazy(() =>
  import('@/components/features/admin/scheduling/yard-bookings/YardBookingsPage').then((m) => ({
    default: m.YardBookingsPage,
  })),
);
export const FinanceAlertsPage = lazy(() =>
  import('@/components/features/admin/finance/alerts/FinanceAlertsPage').then((m) => ({
    default: m.FinanceAlertsPage,
  })),
);
export const FinanceOverviewPage = lazy(() =>
  import('@/components/features/admin/finance/overview/FinanceOverviewPage').then((m) => ({
    default: m.FinanceOverviewPage,
  })),
);
export const OverviewPage = lazy(() =>
  import('@/components/features/admin/dashboard/OverviewPage').then((m) => ({
    default: m.OverviewPage,
  })),
);
export const ReconcilePage = lazy(() =>
  import('@/components/features/admin/finance/reconcile/ReconcilePage').then((m) => ({
    default: m.ReconcilePage,
  })),
);
export const TransactionsPage = lazy(() =>
  import('@/components/features/admin/finance/transactions/TransactionsPage').then((m) => ({
    default: m.TransactionsPage,
  })),
);
export const VouchersPage = lazy(() =>
  import('@/components/features/admin/finance/vouchers/VouchersPage').then((m) => ({
    default: m.VouchersPage,
  })),
);
export const PayrollPage = lazy(() =>
  import('@/components/features/admin/finance/payroll/PayrollPage').then((m) => ({
    default: m.PayrollPage,
  })),
);
export const BudgetsPage = lazy(() =>
  import('@/components/features/admin/finance/budgets/BudgetsPage').then((m) => ({
    default: m.BudgetsPage,
  })),
);
export const FinanceReportsPage = lazy(() =>
  import('@/components/features/admin/finance/reports/FinanceReportsPage').then((m) => ({
    default: m.FinanceReportsPage,
  })),
);
export const DataHubPage = lazy(() => import('@/components/features/admin/DataHubPage'));
export const DocumentsPage = lazy(() =>
  import('@/components/features/admin/documents/DocumentsPage').then((m) => ({
    default: m.DocumentsPage,
  })),
);
export const EvaluationsPage = lazy(() =>
  import('@/components/features/admin/quality/EvaluationsPage').then((m) => ({
    default: m.EvaluationsPage,
  })),
);
export const QualityDashboardPage = lazy(() =>
  import('@/components/features/admin/quality/QualityDashboardPage').then((m) => ({
    default: m.QualityDashboardPage,
  })),
);
export const RegulationsPage = lazy(() =>
  import('@/components/features/admin/documents/regulations/RegulationsPage').then((m) => ({
    default: m.RegulationsPage,
  })),
);
export const MyCenterPage = lazy(() =>
  import('@/components/features/admin/portals/owner/MyCenterPage').then((m) => ({
    default: m.MyCenterPage,
  })),
);
export const MyGroupPage = lazy(() =>
  import('@/components/features/admin/portals/investor/MyGroupPage').then((m) => ({
    default: m.MyGroupPage,
  })),
);
export const MyLearningPage = lazy(() =>
  import('@/components/features/admin/portals/student/MyLearningPage').then((m) => ({
    default: m.MyLearningPage,
  })),
);
export const MyTeachingPage = lazy(() =>
  import('@/components/features/admin/portals/teacher/MyTeachingPage').then((m) => ({
    default: m.MyTeachingPage,
  })),
);