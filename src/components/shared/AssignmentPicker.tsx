import { useId, useState, type KeyboardEvent } from 'react';
import { Field, Input } from './Field';

type Option = { id: string; label: string };
interface Props {
  label: string;
  placeholder: string;
  selectedLabel?: string;
  value: string;
  options: Option[];
  onChange: (id: string) => void;
  search: string;
  setSearch: (value: string) => void;
  loading: boolean;
  failed: boolean;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export function AssignmentPicker({ label, placeholder, selectedLabel, value, options, onChange, search, setSearch, loading, failed, error, required, disabled }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [chosen, setChosen] = useState<Option>();
  const shownLabel = (chosen?.id === value ? chosen?.label : undefined) ?? selectedLabel ?? options.find((option) => option.id === value)?.label ?? '';
  const choices = required ? options : [{ id: '', label: 'Không phân công' }, ...options];
  function close() {
    setOpen(false);
    setActive(-1);
    setSearch('');
  }
  function select(option: Option) {
    setChosen(option);
    onChange(option.id);
    close();
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      const next = event.key === 'ArrowDown' ? Math.min(active + 1, choices.length - 1) : Math.max(active - 1, 0);
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (open && event.key === 'Enter') {
      event.preventDefault();
      if (!loading && choices[active]) select(choices[active]);
    }
  }
  return (
    <div className="relative">
      <Field label={label} required={required} error={error}>
        <Input role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={open && choices[active] ? `${listId}-${active}` : undefined}
          autoComplete="off" placeholder={placeholder} value={open ? search : shownLabel} disabled={disabled}
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={close} onKeyDown={onKeyDown}
          onChange={(event) => { setOpen(true); setActive(-1); setSearch(event.target.value); }} />
      </Field>
      {open && <div className="absolute z-50 mt-1 w-full rounded-md border bg-card shadow-md">
        <ul id={listId} role="listbox" aria-label={label} className="max-h-48 overflow-auto">
          {!loading && !failed && choices.map((option, index) => (
            <li key={option.id} id={`${listId}-${index}`} role="option" aria-selected={option.id === value}
              className={`cursor-pointer px-3 py-2 text-sm hover:bg-accent ${index === active ? 'bg-accent' : ''}`}
              onMouseDown={(event) => event.preventDefault()} onClick={() => select(option)}>{option.label}</li>
          ))}
        </ul>
        {(loading || failed || options.length === 0) && <div role="status" className="px-3 py-2 text-sm">
          {loading ? 'Đang tìm…' : failed ? 'Không tải được danh mục.' : 'Không có kết quả.'}
        </div>}
      </div>}
    </div>
  );
}
