// Read the optional additive dashboard contract while generated clients
// are being synchronized. Missing/invalid values are never converted to zero.
import type { PassRateRow } from '@/api/models';

type SchoolSupervision = {
  students_in_training?: number;
  online_new_7d?: number;
  vehicles_permit_expiring?: number;
  latest_confirmed_session?: PassRateRow;
};
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : undefined;
export function readSchoolSupervision(data: unknown): SchoolSupervision | undefined {
  if (!data || typeof data !== 'object' || !('school_supervision' in data)) return undefined;
  const raw = data.school_supervision;
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string,unknown>;
  const latest = r.latest_confirmed_session;
  let session: PassRateRow | undefined;
  if (latest && typeof latest === 'object') {
    const row = latest as PassRateRow;
    if (typeof row.session_code === 'string' && typeof row.exam_date === 'string' &&
        (row.pass_rate == null || (Number.isFinite(row.pass_rate) && row.pass_rate >= 0 && row.pass_rate <= 100))) session = row;
  }
  return {students_in_training:count(r.students_in_training),online_new_7d:count(r.online_new_7d),vehicles_permit_expiring:count(r.vehicles_permit_expiring),latest_confirmed_session:session};
}

// The existing scoped exam dashboard groups by session × license class.
// Sum the decided results per session, not the unweighted rates of classes.
// Unlike the supervision endpoint, this does not attest that a session is closed.
export function latestResultSession(rows: readonly PassRateRow[]): PassRateRow | undefined {
  const bySession = new Map<string, PassRateRow>();
  for (const row of rows) {
    if (!row.session_id || !row.exam_date || count(row.pass) == null || count(row.fail) == null) continue;
    const previous = bySession.get(row.session_id);
    const pass = (previous?.pass ?? 0) + (row.pass ?? 0);
    const fail = (previous?.fail ?? 0) + (row.fail ?? 0);
    bySession.set(row.session_id, {...row, pass, fail, candidates:(previous?.candidates??0)+(row.candidates??0), pass_rate:pass+fail>0?Math.round(pass/(pass+fail)*1000)/10:null});
  }
  return [...bySession.values()].filter(r=>r.pass_rate!=null).sort((a,b)=>(b.exam_date??'').localeCompare(a.exam_date??'')||(b.session_code??'').localeCompare(a.session_code??''))[0];
}
