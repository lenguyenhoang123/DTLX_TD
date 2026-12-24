import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtMoney } from '@/components/features/admin/format';
import { useGeneratePayroll, useGetPayrollRoster, useListPayrollMonths, usePayPayrollMonth, useSavePayrollRoster } from '@/api/endpoints/finance/finance';
import type { GetPayrollRoster200DataEmployeesItem as StaffEmployee } from '@/api/models';
import { panel } from '@/components/features/admin/finance/extended-shared';
import { employerInsuranceContribution } from './employer-insurance';

export function PayrollPage() {
  const perms = useAuthStore((s) => s.permissions);
  const canWrite = hasPermission(perms, 'finance:write');
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const rosterQ = useGetPayrollRoster();
  const monthsQ = useListPayrollMonths();
  const saveRoster = useSavePayrollRoster();
  const genMut = useGeneratePayroll();
  const payMut = usePayPayrollMonth();

  const [month, setMonth] = useState(defaultMonth);
  const [payrollTab, setPayrollTab] = useState<'months' | 'employees'>('months');
  const [empModal, setEmpModal] = useState<StaffEmployee | 'new' | null>(null);
  const [rateOpen, setRateOpen] = useState(false);
  const [empRate, setEmpRate] = useState('21.5');
  const [workerRate, setWorkerRate] = useState('10.5');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [pos, setPos] = useState('');
  const [dept, setDept] = useState('');
  const [sal, setSal] = useState('');
  const [insSal, setInsSal] = useState('');
  const [hasIns, setHasIns] = useState(true);
  const [active, setActive] = useState(true);

  const roster = rosterQ.data?.data;
  const employees = roster?.employees ?? [];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/payroll/staff'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/payroll/months'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/budgets'] });
    void queryClient.invalidateQueries({ queryKey: ['/api/v1/finance/period-report'] });
  };

  const openEditEmp = (e: StaffEmployee | 'new') => {
    if (e === 'new') {
      setCode(`NV-${String(employees.length + 1).padStart(2, '0')}`);
      setName('');
      setPos('Chuyên viên');
      setDept('Văn phòng');
      setSal('10000000');
      setInsSal('6000000');
      setHasIns(true);
      setActive(true);
    } else {
      setCode(e.code);
      setName(e.full_name);
      setPos(e.position);
      setDept(e.department ?? '');
      setSal(String(e.monthly_salary));
      setInsSal(String(e.insurance_salary));
      setHasIns(e.has_insurance);
      setActive(e.is_active);
    }
    setEmpModal(e);
  };

  const saveEmployee = async () => {
    if (!roster || !code.trim() || !name.trim() || !pos.trim()) {
      toast.error('Nhập đủ mã, họ tên và chức vụ');
      return;
    }
    const nextItem: StaffEmployee = {
      id: empModal && empModal !== 'new' ? empModal.id : crypto.randomUUID(),
      code: code.trim().toUpperCase(),
      full_name: name.trim(),
      position: pos.trim(),
      department: dept.trim() || undefined,
      monthly_salary: Math.max(0, Math.round(Number(sal) || 0)),
      insurance_salary: Math.max(0, Math.round(Number(insSal) || 0)),
      has_insurance: hasIns,
      is_active: active,
    };
    const nextList =
      empModal === 'new'
        ? [...employees, nextItem]
        : employees.map((x) => (x.id === nextItem.id ? nextItem : x));
    try {
      await saveRoster.mutateAsync({ data: {
        employer_insurance_rate: roster.employer_insurance_rate,
        employee_insurance_rate: roster.employee_insurance_rate,
        employees: nextList,
      } });
      toast.success('Đã cập nhật danh sách nhân sự');
      setEmpModal(null);
      invalidate();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  const removeEmployee = async (target: StaffEmployee) => {
    if (!roster) return;
    try {
      await saveRoster.mutateAsync({ data: {
        employer_insurance_rate: roster.employer_insurance_rate,
        employee_insurance_rate: roster.employee_insurance_rate,
        employees: employees.filter((x) => x.id !== target.id),
      } });
      toast.success(`Đã xoá ${target.full_name}`);
      invalidate();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
  };

  if (rosterQ.isPending) return <Loading label="Đang tải dữ liệu lương & bảo hiểm..." />;

  return (
    <section className="space-y-5">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Lương & bảo hiểm nhân viên</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý quỹ lương nhân sự cơ hữu trung tâm, tính mức trích đóng bảo hiểm theo tháng và
            ghi nhận trực tiếp vào sổ thu chi (giáo viên thuộc nhóm NĐT không tính tại đây).
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setEmpRate(((roster?.employer_insurance_rate ?? 0.215) * 100).toFixed(1));
                setWorkerRate(((roster?.employee_insurance_rate ?? 0.105) * 100).toFixed(1));
                setRateOpen(true);
              }}
            >
              Tỷ lệ bảo hiểm ({((roster?.employer_insurance_rate ?? 0.215) * 100).toFixed(1)}%)
            </Button>
            <Button onClick={() => openEditEmp('new')}>
              <Plus size={16} /> Thêm nhân viên
            </Button>
          </div>
        )}
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Nhân viên đang làm việc</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{roster?.active_count ?? 0}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {roster?.insured_count ?? 0} tham gia bảo hiểm
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Quỹ lương tháng dự kiến</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {fmtMoney(roster?.total_monthly_salary)}
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Bảo hiểm TT đóng / tháng</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {fmtMoney(roster?.total_employer_insurance)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tỷ lệ TT đóng: {((roster?.employer_insurance_rate ?? 0.215) * 100).toFixed(1)}%
          </p>
        </div>
        <div className={panel}>
          <p className="text-xs text-muted-foreground">Tổng chi nhân sự / tháng</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-success">
            {fmtMoney((roster?.total_monthly_salary ?? 0) + (roster?.total_employer_insurance ?? 0))}
          </p>
        </div>
      </div>

      <Tabs
        label="Quản lý lương & nhân sự"
        value={payrollTab}
        onChange={setPayrollTab}
        items={[
          {
            value: 'months',
            label: `Kỳ lương & bảo hiểm tháng (${(monthsQ.data?.data ?? []).length})`,
          },
          { value: 'employees', label: `Danh sách nhân viên (${employees.length})` },
        ]}
      />

      {payrollTab === 'months' && (
        <div className={panel}>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Kỳ lương & bảo hiểm theo tháng</h2>
              <p className="text-xs text-muted-foreground">
                Tổng hợp cùng tháng sẽ cập nhật khoản nháp hiện có (không tạo trùng); sau khi Thực
                chi kỳ lương sẽ được khóa sổ.
              </p>
            </div>
            {canWrite && (
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Tháng tính lương">
                  <Input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="w-44"
                  />
                </Field>
                <Button
                  disabled={genMut.isPending || !month}
                  onClick={() =>
                    genMut.mutate(
                      { data: { month } },
                      {
                        onSuccess: () => {
                          toast.success(`Đã tổng hợp lương & bảo hiểm tháng ${month}`);
                          invalidate();
                        },
                        onError: (e) => toast.error(getErrorMessage(e)),
                      },
                    )
                  }
                >
                  {genMut.isPending ? 'Đang tính...' : 'Tổng hợp & ghi sổ tháng'}
                </Button>
              </div>
            )}
          </div>

          {(monthsQ.data?.data ?? []).length === 0 ? (
            <EmptyState title="Chưa có kỳ lương nào được tổng hợp" />
          ) : (
            <div className="ops-data-table">
              <div className="ops-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Kỳ tháng</th>
                      <th>Số NV</th>
                      <th>Quỹ lương</th>
                      <th>Bảo hiểm TT đóng</th>
                      <th>Tổng chi</th>
                      <th>Trạng thái</th>
                      <th className="text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(monthsQ.data?.data ?? []).map((m) => (
                      <tr key={m.month}>
                        <td className="font-semibold">{m.month}</td>
                        <td>{m.employee_count}</td>
                        <td className="whitespace-nowrap">{fmtMoney(m.salary_amount)}</td>
                        <td className="whitespace-nowrap">{fmtMoney(m.insurance_amount)}</td>
                        <td className="whitespace-nowrap font-semibold">{fmtMoney(m.total_amount)}</td>
                        <td>
                          <StatusBadge
                            label={m.locked ? 'Đã thực chi (Khóa sổ)' : 'Đã tổng hợp — chờ chi'}
                            tone={m.locked ? 'good' : 'warn'}
                          />
                        </td>
                        <td className="text-right">
                          {canWrite && !m.locked && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={payMut.isPending}
                              onClick={() =>
                                payMut.mutate(
                                  { month: m.month, data: { amount: m.total_amount, payment_method: 'TRANSFER' } },
                                  {
                                    onSuccess: () => {
                                      toast.success(`Đã thực chi và khóa kỳ lương ${m.month}`);
                                      invalidate();
                                    },
                                    onError: (e) => {
                                      toast.error(getErrorMessage(e));
                                      // 409 = số tiền xác nhận lệch tổng
                                      // hiện tại → refetch để người dùng
                                      // xác nhận lại trên số liệu mới.
                                      invalidate();
                                    },
                                  },
                                )
                              }
                            >
                              Thực chi & Khóa kỳ
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {payrollTab === 'employees' && (
        <div className={panel}>
          <h2 className="mb-3 text-base font-semibold">Danh sách nhân viên trung tâm</h2>
          {roster?.can_view_individuals && (
            <p className="mb-3 text-sm text-muted-foreground">
              Đối chiếu lương đóng bảo hiểm và tỷ lệ trung tâm đóng trước khi lập bảng lương.
            </p>
          )}
          {!roster?.can_view_individuals ? (
            <p className="text-sm text-muted-foreground">
              Tài khoản hiện tại chỉ xem số liệu quỹ lương tổng hợp (cần quyền mở rộng{' '}
              <code>Xem lương từng nhân viên</code> để xem chi tiết từng người).
            </p>
          ) : employees.length === 0 ? (
            <EmptyState title="Chưa có nhân viên nào — bấm “Thêm nhân viên” để bắt đầu" />
          ) : (
            <div className="ops-data-table">
              <div className="ops-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mã NV</th>
                      <th>Họ tên</th>
                      <th>Chức vụ / Bộ phận</th>
                      <th>Lương tháng</th>
                      <th>Lương đóng BH</th>
                      <th>Bảo hiểm trung tâm đóng</th>
                      <th>Bảo hiểm</th>
                      <th>Trạng thái</th>
                      {canWrite && <th className="text-right">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((e) => (
                      <tr key={e.id}>
                        <td className="font-semibold">{e.code}</td>
                        <td>{e.full_name}</td>
                        <td>
                          {e.position}
                          {e.department ? ` · ${e.department}` : ''}
                        </td>
                        <td className="whitespace-nowrap font-medium">{fmtMoney(e.monthly_salary)}</td>
                        <td className="whitespace-nowrap">{fmtMoney(e.insurance_salary)}</td>
                        <td className="whitespace-nowrap">
                          {fmtMoney(employerInsuranceContribution(e, roster.employer_insurance_rate))}
                        </td>
                        <td>
                          <StatusBadge
                            label={e.has_insurance ? 'Có tham gia' : 'Không'}
                            tone={e.has_insurance ? 'good' : 'muted'}
                          />
                        </td>
                        <td>
                          <StatusBadge
                            label={e.is_active ? 'Đang làm' : 'Đã nghỉ'}
                            tone={e.is_active ? 'good' : 'muted'}
                          />
                        </td>
                        {canWrite && (
                          <td className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="ops-row-action"
                                onClick={() => openEditEmp(e)}
                                title="Sửa"
                              >
                                <Pencil size={15} />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="ops-row-action"
                                onClick={() => void removeEmployee(e)}
                                title="Xoá"
                              >
                                <Trash2 size={15} className="text-destructive" />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <FormDialog
        open={empModal !== null}
        onOpenChange={(o) => !o && setEmpModal(null)}
        title={empModal === 'new' ? 'Thêm nhân viên trung tâm' : 'Cập nhật nhân viên'}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mã nhân viên" required>
            <Input value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field label="Họ và tên" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Chức vụ" required>
            <Input value={pos} onChange={(e) => setPos(e.target.value)} />
          </Field>
          <Field label="Bộ phận">
            <Input value={dept} onChange={(e) => setDept(e.target.value)} />
          </Field>
          <Field label="Lương tháng (VNĐ)" required>
            <Input type="number" min={0} value={sal} onChange={(e) => setSal(e.target.value)} />
          </Field>
          <Field label="Mức lương đóng BH (VNĐ)">
            <Input
              type="number"
              min={0}
              value={insSal}
              onChange={(e) => setInsSal(e.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={hasIns}
              onChange={(e) => setHasIns(e.target.checked)}
            />
            Tham gia BHXH / BHYT / BHTN
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Đang làm việc
          </label>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setEmpModal(null)}>
            Huỷ
          </Button>
          <Button onClick={() => void saveEmployee()} disabled={saveRoster.isPending}>
            Lưu nhân viên
          </Button>
        </div>
      </FormDialog>

      <FormDialog
        open={rateOpen}
        onOpenChange={setRateOpen}
        title="Cấu hình tỷ lệ bảo hiểm"
        description="Tỷ lệ trích đóng tính trên mức lương đóng bảo hiểm của nhân viên có tham gia BH."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Trung tâm đóng (%)">
            <Input
              type="number"
              step="0.1"
              value={empRate}
              onChange={(e) => setEmpRate(e.target.value)}
            />
          </Field>
          <Field label="Người lao động đóng (%)">
            <Input
              type="number"
              step="0.1"
              value={workerRate}
              onChange={(e) => setWorkerRate(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRateOpen(false)}>
            Huỷ
          </Button>
          <Button
            onClick={async () => {
              if (!roster) return;
              try {
                await saveRoster.mutateAsync({ data: {
                  employer_insurance_rate: (Number(empRate) || 21.5) / 100,
                  employee_insurance_rate: (Number(workerRate) || 10.5) / 100,
                  employees,
                } });
                toast.success('Đã lưu tỷ lệ bảo hiểm');
                setRateOpen(false);
                invalidate();
              } catch (e) {
                toast.error(getErrorMessage(e));
              }
            }}
          >
            Lưu tỷ lệ
          </Button>
        </div>
      </FormDialog>
    </section>
  );
}

// ==================== 3. Ngân sách & Dự toán năm (/admin/budgets) ====================
