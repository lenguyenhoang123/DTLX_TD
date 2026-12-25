import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { useListTrainingClasses } from '@/api/admissions';
import { LICENSE_CLASSES, type JsonMap, num, type FormProps } from '@/components/features/admin/settings/settings-meta';
import { learnersPerVehicleLimit } from '@/configs/legal-limits';
import {
  MAX_UNCAPPED_QUOTA_COEFFICIENT,
  MIN_QUOTA_COEFFICIENT,
  quotaCoefficientError,
} from '@/components/features/admin/settings/quota-coefficients';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

interface CoeffRow {
  cls: string;
  coef: string | number;
}

interface KvRow {
  key: string;
  value: string;
}

export function QuotaConfigForm({ initial, onSave, pending, canManage }: FormProps) {
  const catalogQuery = useListTrainingClasses({ active_only: true });
  const availableClasses = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ code: string; label: string }> = [];
    for (const tc of catalogQuery.data?.data ?? []) {
      const key = tc.code.trim().toUpperCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        code: tc.code,
        label:
          tc.short_label && tc.short_label.toUpperCase() !== tc.code.toUpperCase()
            ? `${tc.code} — ${tc.short_label}`
            : `${tc.code} — ${tc.name}`,
      });
    }
    for (const fallback of LICENSE_CLASSES) {
      const key = fallback.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ code: fallback, label: fallback });
    }
    return list;
  }, [catalogQuery.data]);

  const coef = (initial.coefficients ?? {}) as JsonMap;
  const evidence = (initial.facility_evidence ?? {}) as JsonMap;
  const [rows, setRows] = useState<CoeffRow[]>(() =>
    Object.entries(coef).map(([cls, raw]) => ({ cls, coef: num(raw) })),
  );
  const [kvRows, setKvRows] = useState<KvRow[]>(() =>
    Object.entries(evidence).map(([key, raw]) => ({ key, value: String(raw ?? '') })),
  );
  const [deptMax, setDeptMax] = useState<string | number>(
    initial.dept_max_quota === undefined || initial.dept_max_quota === null
      ? ''
      : num(initial.dept_max_quota),
  );
  // [Alignment-02 §6/HDSD Hình 18] 3 chỉ số CSVC typed — capacity =
  // min(phòng LT×500, phòng kỹ thuật×500, sân tập×1.000).
  const numInit = (v: unknown) =>
    v === undefined || v === null ? '' : num(v);
  const [theoryRooms, setTheoryRooms] = useState<string | number>(
    numInit(initial.facility_theory_rooms),
  );
  const [techRooms, setTechRooms] = useState<string | number>(
    numInit(initial.facility_tech_rooms),
  );
  const [yards, setYards] = useState<string | number>(
    numInit(initial.facility_yards),
  );
  const [err, setErr] = useState('');
  const coefficientRows = rows.map((row) => {
    const limit = learnersPerVehicleLimit(row.cls);
    return { ...row, limit, error: quotaCoefficientError(row.coef, limit) };
  });
  const patch = (i: number, k: keyof CoeffRow, val: string | number) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  const patchKv = (i: number, k: keyof KvRow, val: string) =>
    setKvRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const filled = coefficientRows.filter((r) => r.cls.trim());
        const invalid = filled.find((r) => r.error);
        if (invalid) {
          setErr(`Hạng ${invalid.cls}: ${invalid.error}`);
          return;
        }
        if (deptMax !== '' && num(deptMax) < 0) {
          setErr('Lưu lượng Sở phải >= 0.');
          return;
        }
        for (const [label, v] of [
          ['Phòng học lý thuyết', theoryRooms],
          ['Phòng kỹ thuật ô tô', techRooms],
          ['Sân tập lái ô tô', yards],
        ] as const) {
          if (v !== '' && num(v) < 0) {
            setErr(`${label} phải >= 0.`);
            return;
          }
        }
        const value: JsonMap = {
          coefficients: Object.fromEntries(
            filled.map((r) => [r.cls.trim().toUpperCase(), num(r.coef)]),
          ),
        };
        if (deptMax !== '') value.dept_max_quota = num(deptMax);
        if (theoryRooms !== '') value.facility_theory_rooms = num(theoryRooms);
        if (techRooms !== '') value.facility_tech_rooms = num(techRooms);
        if (yards !== '') value.facility_yards = num(yards);
        const ev = Object.fromEntries(
          kvRows.filter((r) => r.key.trim()).map((r) => [r.key.trim(), r.value]),
        );
        if (Object.keys(ev).length) value.facility_evidence = ev;
        setErr('');
        onSave(value);
      }}
    >
      <p className="text-xs text-muted-foreground">
        Điểm lưu lượng của mỗi giáo viên thực hành tính theo hạng của giáo viên.
        Hạng chưa khai báo dùng hệ số mặc định nếu có.
      </p>
      {coefficientRows.map((r, i) => (
        <div key={i} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <Field label="Hạng giáo viên" required>
            <Select
              value={r.cls}
              onChange={(e) => patch(i, 'cls', e.target.value)}
              disabled={!canManage}
            >
              <option value="">-- Hạng --</option>
              {r.cls &&
                !availableClasses.some(
                  (item) => item.code.toUpperCase() === r.cls.trim().toUpperCase(),
                ) && <option value={r.cls}>{r.cls}</option>}
              {availableClasses.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Hệ số HV/GV thực hành"
            hint={r.limit === undefined ? undefined : `Tối đa theo quy định: ${r.limit}`}
            error={r.cls.trim() && r.coef !== '' ? r.error : undefined}
          >
            <Input
              type="number"
              min={MIN_QUOTA_COEFFICIENT}
              max={r.limit ?? MAX_UNCAPPED_QUOTA_COEFFICIENT}
              step="any"
              value={r.coef}
              onChange={(e) => patch(i, 'coef', e.target.value)}
              disabled={!canManage}
            />
          </Field>
          {canManage && (
            <Button
              type="button"
              variant="ghost"
              className="ops-row-action justify-self-end"
              aria-label="Xoá hệ số"
              onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      ))}
      {canManage && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setRows((rs) => [...rs, { cls: '', coef: '' }])}
        >
          <Plus className="h-4 w-4" /> Thêm hệ số
        </Button>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Lưu lượng tối đa theo Sở (HV)"
          hint="Để trống = chưa khai báo — đối chiếu phân bổ nội bộ"
        >
          <Input
            type="number"
            min={0}
            step="any"
            value={deptMax}
            placeholder="Chưa cấu hình"
            onChange={(e) => setDeptMax(e.target.value)}
            disabled={!canManage}
          />
        </Field>
      </div>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Cơ sở vật chất — đối chiếu năng lực lưu lượng
        </legend>
        <p className="text-xs text-muted-foreground">
          Năng lực = min(phòng LT × 500, phòng kỹ thuật × 500, sân tập × 1.000) HV.
          Để trống = chưa khai báo → trang Phân bổ báo chưa đủ cấu hình.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Phòng học lý thuyết">
            <Input
              type="number"
              min={0}
              step="any"
              value={theoryRooms}
              placeholder="Chưa khai báo"
              onChange={(e) => setTheoryRooms(e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Phòng kỹ thuật ô tô">
            <Input
              type="number"
              min={0}
              step="any"
              value={techRooms}
              placeholder="Chưa khai báo"
              onChange={(e) => setTechRooms(e.target.value)}
              disabled={!canManage}
            />
          </Field>
          <Field label="Sân tập lái ô tô">
            <Input
              type="number"
              min={0}
              step="any"
              value={yards}
              placeholder="Chưa khai báo"
              onChange={(e) => setYards(e.target.value)}
              disabled={!canManage}
            />
          </Field>
        </div>
      </fieldset>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Dữ liệu đối chiếu CSVC khác (tuỳ ý)
        </legend>
        {kvRows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
            <Field label="Chỉ số">
              <Input
                value={r.key}
                placeholder="vd: yard_area_m2"
                onChange={(e) => patchKv(i, 'key', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            <Field label="Giá trị">
              <Input
                value={r.value}
                onChange={(e) => patchKv(i, 'value', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                className="ops-row-action justify-self-end"
                aria-label="Xoá chỉ số"
                onClick={() => setKvRows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {canManage && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setKvRows((rs) => [...rs, { key: '', value: '' }])}
          >
            <Plus className="h-4 w-4" /> Thêm chỉ số
          </Button>
        )}
      </fieldset>
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
