import { useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalendarDatePicker } from '@/components/ui/calendar-date-picker';
import { Input } from '@/components/shared/Field';
import type { FormProps } from '@/components/features/admin/settings/settings-meta';
import { buildHolidays, MAX_HOLIDAYS, type HolidayDay } from '@/components/features/admin/settings/holidays';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

interface HolidayRow extends HolidayDay {
  id: number;
}

export function HolidaysForm({ initial, onSave, pending, canManage }: FormProps) {
  const [rows, setRows] = useState<HolidayRow[]>(() => {
    const days = Array.isArray(initial.days) ? initial.days : [];
    return days.map((item: Partial<HolidayDay> | null, id) => ({
      id,
      date: typeof item?.date === 'string' ? item.date : '',
      name: typeof item?.name === 'string' ? item.name : '',
    }));
  });
  const nextId = useRef(rows.length);
  const [err, setErr] = useState('');
  const disabled = !canManage || pending;
  const patch = (id: number, key: keyof HolidayDay, value: string) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, [key]: value } : row)));

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled) return;
        const result = buildHolidays(rows);
        if ('error' in result) {
          setErr(result.error);
          return;
        }
        setErr('');
        onSave(result);
      }}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[24rem] text-left text-sm">
          <thead>
            <tr className="border-b">
              <th scope="col" className="p-2">Ngày</th>
              <th scope="col" className="p-2">Tên ngày nghỉ</th>
              {canManage && <th scope="col" className="w-12" aria-label="Thao tác" />}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={canManage ? 3 : 2} className="p-2 text-muted-foreground">Chưa có ngày nghỉ.</td></tr>
            )}
            {rows.map((row, index) => (
              <tr key={row.id} className="border-b">
                <td className="w-48 p-2">
                  <CalendarDatePicker
                    aria-label={`Ngày nghỉ, dòng ${index + 1}`}
                    value={row.date}
                    onValueChange={(value) => patch(row.id, 'date', value)}
                    disabled={disabled}
                  />
                </td>
                <td className="p-2">
                  <Input
                    aria-label={`Tên ngày nghỉ, dòng ${index + 1}`}
                    value={row.name}
                    onChange={(event) => patch(row.id, 'name', event.target.value)}
                    disabled={disabled}
                  />
                </td>
                {canManage && (
                  <td className="p-2">
                    <Button
                      type="button"
                      variant="ghost"
                      className="ops-row-action"
                      aria-label={`Xóa ngày nghỉ, dòng ${index + 1}`}
                      disabled={disabled}
                      onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canManage && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled || rows.length >= MAX_HOLIDAYS}
          onClick={() => {
            const row = { id: nextId.current++, date: '', name: '' };
            setRows((current) => [...current, row]);
          }}
        >
          <Plus className="h-4 w-4" /> Thêm ngày nghỉ
        </Button>
      )}
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
