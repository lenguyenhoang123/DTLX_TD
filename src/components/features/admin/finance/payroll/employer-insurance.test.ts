import { describe, expect, it } from 'vitest';
import { employerInsuranceContribution } from './employer-insurance';

const employee = { is_active: true, has_insurance: true, monthly_salary: 8_000_000, insurance_salary: 5_000_010 };

describe('employerInsuranceContribution', () => {
  it('uses the insurance salary and rounds the amount to whole đồng', () => {
    expect(employerInsuranceContribution(employee, 0.215)).toBe(1_075_002);
  });

  it('uses the monthly salary when no insurance salary is configured', () => {
    expect(employerInsuranceContribution({ ...employee, insurance_salary: 0 }, 0.2)).toBe(1_600_000);
  });

  it('does not count employees who are inactive or uninsured', () => {
    expect(employerInsuranceContribution({ ...employee, is_active: false }, 0.215)).toBe(0);
    expect(employerInsuranceContribution({ ...employee, has_insurance: false }, 0.215)).toBe(0);
  });
});
