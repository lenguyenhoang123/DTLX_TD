import type { DocMeta, DocMetaEffectivenessStatus, DocMetaLegalStatus, DocMetaMilestonesItem } from '@/api/models';

export interface MetaFields {
  description: string;
  subject: string;
  license_class: string;
  doc_no: string;
  issuing_authority: string;
  issued_date: string;
  effective_date: string;
  effectiveness_status: DocMetaEffectivenessStatus | '';
  source: string;
  source_url: string;
  summary: string;
  legal_status: DocMetaLegalStatus | '';
  milestones: DocMetaMilestonesItem[];
}

export const EMPTY_META: MetaFields = {
  description: '',
  subject: '',
  license_class: '',
  doc_no: '',
  issuing_authority: '',
  issued_date: '',
  effective_date: '',
  effectiveness_status: '',
  source: '',
  source_url: '',
  summary: '',
  legal_status: '',
  milestones: [],
};

export function metaFrom(m?: DocMeta): MetaFields {
  return {
    description: m?.description ?? '',
    subject: m?.subject ?? '',
    license_class: m?.license_class ?? '',
    doc_no: m?.doc_no ?? '',
    issuing_authority: m?.issuing_authority ?? '',
    issued_date: m?.issued_date ?? '',
    effective_date: m?.effective_date ?? '',
    effectiveness_status: m?.effectiveness_status ?? '',
    source: m?.source ?? '',
    source_url: m?.source_url ?? '',
    summary: m?.summary ?? '',
    legal_status: m?.legal_status ?? '',
    milestones: m?.milestones ?? [],
  };
}
/** Chỉ field có giá trị mới vào patch — merge phía BE giữ field cũ. */

export function metaPatch(f: MetaFields): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) {
    if (k === 'milestones') {
      const rows = f.milestones.filter((ms) => ms.date || ms.label);
      if (rows.length) {
        out.milestones = rows.map((ms) => {
          const row: DocMetaMilestonesItem = {
            date: ms.date,
            label: ms.label,
            ready: !!ms.ready,
          };
          if (ms.basis) row.basis = ms.basis;
          if (ms.owner) row.owner = ms.owner;
          return row;
        });
      }
      continue;
    }
    if (v !== '') out[k] = v;
  }
  return out;
}
