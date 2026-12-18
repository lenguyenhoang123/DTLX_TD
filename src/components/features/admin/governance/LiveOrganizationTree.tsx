import { useMemo, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, Network, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ListOrgUnits200DataItem as Unit } from '@/api/models';
import { ORG_KIND_LABELS } from './governance-meta';
import { buildLiveOrgForest, type LiveOrgNode } from './school-org-reference';

type Props = {
  units: Unit[];
  pending: boolean;
  error?: string;
  onSelect: (unit: Unit) => void;
  onAddRoot?: () => void;
  onAddChild?: (unit: Unit) => void;
};

export function LiveOrganizationTree({
  units,
  pending,
  error,
  onSelect,
  onAddRoot,
  onAddChild,
}: Props) {
  const forest = useMemo(() => buildLiveOrgForest(units), [units]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggleAll = (open: boolean) =>
    setExpanded(Object.fromEntries(units.map((unit) => [unit.id, open])));
  const setOpen = (id: string, open: boolean) =>
    setExpanded((old) => ({ ...old, [id]: open }));

  function renderNode({ unit, children, missingParent }: LiveOrgNode, depth: number) {
    const open = expanded[unit.id] ?? depth < 2;
    const Icon = open ? ChevronDown : ChevronRight;
    return (
      <li key={unit.id}>
        <div className={`school-live-row ${!depth ? 'school-live-row--root' : ''}`}>
          {children.length ? (
            <button
              type="button"
              className="school-live-toggle"
              aria-expanded={open}
              aria-label={`${open ? 'Thu gọn' : 'Mở'} nhánh ${unit.name}`}
              onClick={() => setOpen(unit.id, !open)}
            >
              <Icon size={17} aria-hidden />
            </button>
          ) : (
            <span className="school-live-toggle--spacer" aria-hidden />
          )}
          <button type="button" className="school-live-unit" onClick={() => onSelect(unit)}>
            <Building2 size={18} aria-hidden />
            <span>
              <strong>{unit.name}</strong>
              <small>
                Cấp {depth + 1} · {ORG_KIND_LABELS[unit.kind] ?? unit.kind}
                {children.length > 0 && ` · ${children.length} đơn vị cấp dưới`}
                {!unit.is_active && ' · Ngừng hoạt động'}
                {missingParent && ' · Chưa thấy cấp trên'}
              </small>
            </span>
          </button>
          {onAddChild && unit.is_active && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="school-live-add"
              aria-label={`Thêm cấp dưới cho ${unit.name}`}
              onClick={() => {
                setOpen(unit.id, true);
                onAddChild(unit);
              }}
            >
              <Plus size={16} aria-hidden /> <span>Thêm cấp dưới</span>
            </Button>
          )}
        </div>
        {open && children.length > 0 && (
          <ul className="school-live-children">
            {children.map((node) => renderNode(node, depth + 1))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <section className="school-org-card school-live-org" aria-labelledby="school-live-title">
      <header className="school-org-chart-intro">
        <div>
          <h2 id="school-live-title"><Network size={19} aria-hidden /> Sơ đồ thực tế</h2>
          <p>
            {units.length} đơn vị · {forest.length} nhánh gốc. Bấm tên đơn vị để xem chi tiết.
          </p>
        </div>
        {onAddRoot && (
          <Button type="button" size="sm" onClick={onAddRoot}>
            <Plus size={16} aria-hidden /> Thêm đơn vị gốc
          </Button>
        )}
      </header>
      {pending && <p className="school-org-note" role="status">Đang tải sơ đồ…</p>}
      {error && <p className="school-org-note" role="alert">{error}</p>}
      {!pending && !error && !forest.length && (
        <p className="school-org-note">Chưa có đơn vị nào. Hãy bắt đầu bằng một đơn vị gốc.</p>
      )}
      {forest.length > 0 && (
        <>
          <div className="school-live-controls">
            <Button type="button" size="sm" variant="ghost" onClick={() => toggleAll(true)}>Mở tất cả</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => toggleAll(false)}>Thu gọn</Button>
          </div>
          <ul className="school-live-tree">{forest.map((node) => renderNode(node, 0))}</ul>
        </>
      )}
    </section>
  );
}
