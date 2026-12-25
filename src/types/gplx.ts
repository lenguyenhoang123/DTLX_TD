// GPLX issuance snapshot stored inside Enrollment.progress.gplx_issuance —
// the progress map is schema-less, so this shape is maintained by hand
// (mirrors BE internal/modules/course gplx_issuance payload).
export type GplxIssuanceInfoStatus =
  | 'WAITING_ISSUANCE'
  | 'ISSUED'
  | 'DELIVERED';

export interface GplxIssuanceInfo {
  status?: GplxIssuanceInfoStatus;
  license_no?: string;
  issued_date?: string;
  delivered_date?: string;
  digital?: boolean;
  receiver_name?: string;
  archive_code?: string;
  note?: string;
  updated_at?: string;
  updated_by?: string;
}
