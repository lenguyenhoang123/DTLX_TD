import type { GetPayrollRoster200DataEmployeesItem } from '@/api/models';

type InsuranceEmployee = Pick<
  GetPayrollRoster200DataEmployeesItem,
  'is_active' | 'has_insurance' | 'monthly_salary' | 'insurance_salary'
>;

export function employerInsuranceContribution(employee: InsuranceEmployee, rate?: number): number {
  if (!employee.is_active || !employee.has_insurance) return 0;
  // The payroll service uses monthly salary when no insurance base is set.
  const insuranceSalary = employee.insurance_salary ?? 0;
  const base = insuranceSalary > 0 ? insuranceSalary : employee.monthly_salary ?? 0;
  return Math.round(base * (rate && rate > 0 ? rate : 0.215));
}
