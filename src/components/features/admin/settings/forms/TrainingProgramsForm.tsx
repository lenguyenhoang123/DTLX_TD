import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { useListAdmissionCampuses, useListTrainingClasses } from '@/api/admissions';
import { TRAINING_PROGRAM_DEFAULTS } from '@/configs/center-info';
import { courseDurationLimit } from '@/configs/legal-limits';
import {
  flattenProgramEntries,
  LICENSE_CLASSES,
  type JsonMap,
  num,
  type FormProps,
} from '@/components/features/admin/settings/settings-meta';
import { programHourChecks, type ProgramHours } from '@/components/features/admin/settings/training-program-hours';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

interface ProgramRow extends ProgramHours {
  /** '' = định mức mặc định áp dụng mọi cơ sở. */
  campus: string;
  cls: string;
  dat_km: string | number;
  passing_score: string | number;
  // Ô không bắt buộc để trống thì không gửi.
  yard_km: string | number;
  duration_days: string | number;
  duration_months: string | number;
  dat_night_hours: string | number;
  dat_auto_hours: string | number;
}

const OPT_PROGRAM_FIELDS = [
  ['duration_months', 'Thời lượng (tháng)'],
  ['duration_days', 'Số ngày tối đa'],
  ['total_hours', 'Tổng giờ'],
  ['practice_hours', 'Giờ thực hành'],
  ['yard_hours', 'Giờ sân'],
  ['yard_km', 'Km sân'],
  ['road_hours', 'Giờ đường'],
  ['dat_night_hours', 'Giờ DAT ban đêm'],
  ['dat_auto_hours', 'Giờ DAT số tự động'],
] as const satisfies ReadonlyArray<readonly [keyof ProgramRow, string]>;

const hoursFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });

function isMotorbikeClass(cls: string): boolean {
  const code = cls.trim().toUpperCase();
  return code === 'A1' || code === 'A';
}

function blankProgramRow(): ProgramRow {
  return {
    campus: '',
    cls: '',
    theory_hours: 0,
    cabin_hours: 0,
    dat_km: 0,
    passing_score: 0,
    yard_hours: '',
    yard_km: '',
    road_hours: '',
    duration_days: '',
    duration_months: '',
    total_hours: '',
    practice_hours: '',
    dat_night_hours: '',
    dat_auto_hours: '',
  };
}

export function TrainingProgramsForm({ initial, onSave, pending, canManage }: FormProps) {
  const catalogQuery = useListTrainingClasses({ active_only: true });
  const campusesQuery = useListAdmissionCampuses();
  const campuses = useMemo(
    () => (campusesQuery.data?.data ?? []).filter((c) => c.is_active),
    [campusesQuery.data],
  );

  // campus code → set of class codes enabled there (campus.class_codes
  // ∪ training_classes.campus_codes — same union as course creation).
  const campusClasses = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const add = (campus: string, cls: string) => {
      const c = campus.trim().toUpperCase();
      const k = cls.trim().toUpperCase();
      if (!c || !k) return;
      if (!map.has(c)) map.set(c, new Set());
      map.get(c)!.add(k);
    };
    for (const cp of campusesQuery.data?.data ?? []) {
      for (const cls of cp.class_codes ?? []) add(cp.code, cls);
    }
    for (const tc of catalogQuery.data?.data ?? []) {
      for (const cpCode of tc.campus_codes ?? []) add(cpCode, tc.code);
    }
    return map;
  }, [campusesQuery.data, catalogQuery.data]);

  const classesForCampus = (campus: string) => {
    const key = campus.trim().toUpperCase();
    if (!key) return availableClasses;
    const allowed = campusClasses.get(key);
    if (!allowed || allowed.size === 0) return availableClasses;
    return availableClasses.filter((item) => allowed.has(item.code.toUpperCase()));
  };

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
    for (const fallback of [...LICENSE_CLASSES, ...Object.keys(TRAINING_PROGRAM_DEFAULTS)]) {
      const key = fallback.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ code: fallback, label: fallback });
    }
    return list;
  }, [catalogQuery.data]);

  const [rows, setRows] = useState<ProgramRow[]>(() => {
    const entries = flattenProgramEntries(initial);
    for (const cls of ['A1', 'A'] as const) {
      if (!entries.some((entry) => entry.cls.trim().toUpperCase() === cls)) {
        entries.push({
          campus: '',
          cls,
          prog: { ...TRAINING_PROGRAM_DEFAULTS[cls], duration_days: courseDurationLimit(cls) },
        });
      }
    }
    return entries.map(({ campus, cls, prog: p }) => {
      const opt = (k: string) => (p[k] == null || p[k] === '' ? '' : num(p[k]));
      return {
        campus,
        cls,
        theory_hours: num(p.theory_hours),
        cabin_hours: num(p.cabin_hours),
        dat_km: num(p.dat_km),
        yard_hours: opt('yard_hours'),
        yard_km: opt('yard_km'),
        road_hours: opt('road_hours'),
        duration_days: opt('duration_days'),
        passing_score: num(p.passing_score),
        duration_months: opt('duration_months'),
        total_hours: opt('total_hours'),
        practice_hours: opt('practice_hours'),
        dat_night_hours: opt('dat_night_hours'),
        dat_auto_hours: opt('dat_auto_hours'),
      };
    });
  });
  const [err, setErr] = useState('');
  const patch = (i: number, k: keyof ProgramRow, val: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  const changeClass = (i: number, cls: string) =>
    setRows((rs) => rs.map((r, j) => {
      if (j !== i) return r;
      if (isMotorbikeClass(cls) && !isMotorbikeClass(r.cls)) {
        return { ...r, cls, duration_months: '', duration_days: courseDurationLimit(cls) ?? '' };
      }
      return { ...r, cls };
    }));
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const filled = rows.filter((r) => r.cls.trim());
        if (!filled.length) {
          setErr('Cần ít nhất một hạng đào tạo.');
          return;
        }
        const seen = new Set<string>();
        for (const r of filled) {
          const dup = `${r.campus.trim().toUpperCase()}/${r.cls.trim().toUpperCase()}`;
          if (seen.has(dup)) {
            setErr(
              `Trùng định mức hạng ${r.cls.trim().toUpperCase()} tại ${r.campus.trim().toUpperCase() || 'định mức chung'}.`,
            );
            return;
          }
          seen.add(dup);
        }
        const value: JsonMap = {};
        for (const r of filled) {
          const campus = r.campus.trim().toUpperCase();
          const cls = r.cls.trim().toUpperCase();
          const title = campus ? `Hạng ${cls} tại ${campus}` : `Hạng ${cls}`;
          const theoryHours = num(r.theory_hours);
          const cabinHours = num(r.cabin_hours);
          const mismatch = programHourChecks({
            ...r,
            theory_hours: theoryHours,
            cabin_hours: cabinHours,
          }).find((check) => !check.matches);
          if (mismatch) {
            setErr(`${title}: ${mismatch.label.toLowerCase()} lệch ${hoursFormat.format(mismatch.difference)} giờ.`);
            return;
          }

          if (r.duration_days !== '') {
            const days = Number(r.duration_days);
            const limit = courseDurationLimit(cls);
            if (!Number.isSafeInteger(days) || days < 0) {
              setErr(`${title}: Số ngày tối đa phải là số nguyên không âm.`);
              return;
            }
            if (limit !== undefined && days > limit) {
              setErr(`${title}: Số ngày tối đa không được vượt ${limit} ngày.`);
              return;
            }
          }

          const prog: JsonMap = {
            theory_hours: theoryHours,
            cabin_hours: cabinHours,
            dat_km: num(r.dat_km),
            passing_score: num(r.passing_score),
          };
          for (const [k] of OPT_PROGRAM_FIELDS) {
            if (r[k] !== '') prog[k] = num(r[k]);
          }
          if (campus) {
            const group = (value[campus] ??= {} as JsonMap) as JsonMap;
            group[cls] = prog;
          } else {
            value[cls] = prog;
          }
        }
        setErr('');
        onSave(value);
      }}
    >
      {rows.map((r, i) => (
        <div key={i} className="space-y-3 rounded-md border p-3">
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3 lg:grid-cols-7">
            <Field label="Cơ sở">
              <Select
                value={r.campus}
                onChange={(e) => patch(i, 'campus', e.target.value)}
                disabled={!canManage}
              >
                <option value="">Mặc định chung</option>
                {r.campus &&
                  !campuses.some(
                    (c) => c.code.toUpperCase() === r.campus.trim().toUpperCase(),
                  ) && <option value={r.campus}>{r.campus}</option>}
                {campuses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.short_name || c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Hạng" required>
              <Select
                value={r.cls}
                onChange={(e) => changeClass(i, e.target.value)}
                disabled={!canManage}
              >
                <option value="">-- Hạng --</option>
                {r.cls &&
                  !classesForCampus(r.campus).some(
                    (item) => item.code.toUpperCase() === r.cls.trim().toUpperCase(),
                  ) && <option value={r.cls}>{r.cls}</option>}
                {classesForCampus(r.campus).map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Giờ lý thuyết">
              <Input
                type="number"
                min={0}
                step="any"
                value={r.theory_hours}
                disabled={!canManage}
                onChange={(e) => patch(i, 'theory_hours', e.target.value)}
              />
            </Field>
            <Field label="Giờ cabin">
              <Input
                type="number"
                min={0}
                step="any"
                value={r.cabin_hours}
                disabled={!canManage}
                onChange={(e) => patch(i, 'cabin_hours', e.target.value)}
              />
            </Field>
            <Field label="Km đường (DAT)">
              <Input
                type="number"
                min={0}
                step="any"
                value={r.dat_km}
                disabled={!canManage}
                onChange={(e) => patch(i, 'dat_km', e.target.value)}
              />
            </Field>
            <Field label="Điểm đạt">
              <Input
                type="number"
                min={0}
                step="any"
                value={r.passing_score}
                disabled={!canManage}
                onChange={(e) => patch(i, 'passing_score', e.target.value)}
              />
            </Field>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                className="ops-row-action justify-self-end"
                aria-label="Xoá hạng"
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {OPT_PROGRAM_FIELDS.filter(([k]) =>
              k !== 'duration_months' || !isMotorbikeClass(r.cls) || r.duration_months !== '',
            ).map(([k, label]) => (
              <Field key={k} label={label} hint="Để trống = chưa cấu hình">
                <Input
                  type="number"
                  min={0}
                  step={k === 'duration_days' ? 1 : 'any'}
                  value={r[k]}
                  placeholder="Chưa cấu hình"
                  disabled={!canManage}
                  onChange={(e) => patch(i, k, e.target.value)}
                />
              </Field>
            ))}
          </div>
          {programHourChecks(r).map(({ label, difference, matches }) => (
            <p key={label} className={matches ? 'text-xs text-muted-foreground' : 'text-xs text-destructive'}>
              {label}: {matches ? 'khớp' : `lệch ${hoursFormat.format(difference)} giờ`}.
            </p>
          ))}
        </div>
      ))}
      {canManage && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setRows((rs) => [...rs, blankProgramRow()])}
        >
          <Plus className="h-4 w-4" /> Thêm hạng
        </Button>
      )}
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
