import { describe, expect, it } from 'vitest';
import type { AuditLogEntry } from '@/api/models';
import { actionLabel, fieldLabel, tableLabel } from '@/lib/audit-labels';
import {
  changeSentence,
  entryChanges,
  entrySource,
  entryTarget,
  hasMaskedChange,
} from '@/lib/audit-timeline';

// Mã thao tác, bảng và cột máy chủ đang ghi vào nhật ký. Thêm mã ở máy chủ thì thêm vào đây.
const ACTIONS = `
  ADMISSION_CAMPUS_CLASS_TOGGLE ADMISSION_CAMPUS_DELETE ADMISSION_CAMPUS_UPSERT AUDIT_EXPORT
  AUDIT_IDENTITY_VIEW BUDGET_SAVE CERT_ISSUE CERT_PRINT COURSE_CREATE COURSE_DELETE
  COURSE_DOSSIERS_DOWNLOAD COURSE_RESTORE COURSE_TRAINING_PLAN_SET COURSE_UPDATE
  DOCUMENT_DELETE DOCUMENT_DOWNLOAD DOCUMENT_LEGAL_VERIFY DOCUMENT_UPDATE DOCUMENT_UPLOAD
  DOSSIER_DOWNLOAD ENROLLMENT_CREATE ENROLLMENT_DELETE ENROLLMENT_DOCUMENT_DELETE
  ENROLLMENT_DOCUMENT_MARK ENROLLMENT_DOCUMENT_UPLOAD ENROLLMENT_GPLX_UPDATE
  ENROLLMENT_PROGRESS_MANUAL ENROLLMENT_RESTORE ENROLLMENT_TRANSITION ENROLLMENT_UPDATE
   EXAM_CANDIDATE_ADD EXAM_CANDIDATE_IDENTITY EXAM_CANDIDATE_REMOVE EXAM_CANDIDATE_UPDATE EXAM_FEE_PAYMENT
  EXAM_FEE_REMIT EXAM_FILING_EXPORT EXAM_RESULT_SET EXAM_SESSION_CONFIRM EXAM_SESSION_CREATE
  EXAM_SESSION_DELETE EXAM_SESSION_RESTORE EXAM_SESSION_UPDATE GOV_MEMBER_ADD
  GOV_MEMBER_REMOVE GOV_MEMBER_UPDATE GOV_ORG_CREATE GOV_ORG_DELETE GOV_ORG_UPDATE
  GOV_RESOLUTION_CREATE GOV_RESOLUTION_RESULT GOV_RESOLUTION_UPDATE GOV_TASK_COMPLETE
  GOV_TASK_CREATE GOV_TASK_PROGRESS GOV_TASK_UPDATE GRADUATION_CONFIRM IMPORT_CONFIRM
  INSTRUCTOR_CREATE INSTRUCTOR_DELETE INSTRUCTOR_DOCUMENT_UPLOAD INSTRUCTOR_HISTORY
  INSTRUCTOR_RESTORE INSTRUCTOR_UPDATE INVESTOR_CREATE INVESTOR_DELETE INVESTOR_RESTORE
  INVESTOR_UPDATE LOGIN LOGOUT ONLINE_ADMISSION_REVIEW ONLINE_ADMISSION_SUBMIT
  ONLINE_ADMISSION_SUPPLEMENT PASSWORD_CHANGE PAYROLL_GENERATE PAYROLL_PAY PAYROLL_STAFF_SAVE
  PRACTICE_YARD_COLLECT PRACTICE_YARD_CREATE PRACTICE_YARD_PROOF PRACTICE_YARD_REMIT
  PRACTICE_YARD_REMIT_RESOLVE QUOTA_ALLOCATION_CONFIRM RBAC_CLEAR_OVERRIDE
  RBAC_COPY_OVERRIDES RBAC_GRANT_PERMISSION RBAC_RESTORE_DEFAULTS RBAC_REVOKE_PERMISSION
  RBAC_ROLE_ACTIVATE RBAC_ROLE_CLONE RBAC_ROLE_CREATE RBAC_ROLE_DEACTIVATE RBAC_ROLE_UPDATE
  RBAC_ROLE_UPDATE_BASELINE RBAC_USER_RESET_OVERRIDES RBAC_USER_UPDATE_OVERRIDES
  REFRESH_REUSE_REVOKED REFRESH_ROTATE REPORT1_APPROVE REPORT1_EXPORT REPORT2_EXPORT REPORT1_FILE
  REPORT1_SUBMIT REPORT2_SUBMIT RULE_VERSION_CREATE RULE_VERSION_DELETE RULE_VERSION_UPDATE
  SATISFACTION_SET SCHEDULE_CREATE SCHEDULE_DELETE SCHEDULE_PARTICIPANT_ADD
  SCHEDULE_PARTICIPANT_REMOVE SCHEDULE_PARTICIPANT_RESULT SCHEDULE_PLAN_CONFIRM
  SCHEDULE_PLAN_CREATE SCHEDULE_PLAN_DELETE
  SCHEDULE_UPDATE SETTING_LOGO_UPLOAD SETTING_UPDATE STUDENT_CREATE STUDENT_DELETE
  STUDENT_IDENTITY_VIEW STUDENT_RESTORE STUDENT_UPDATE SUBMISSION_CANCEL SUBMISSION_CREATE
  SUBMISSION_PAYMENT SUBMISSION_PROOF SUBMISSION_REFUND TRAINING_CLASS_UPSERT USER_CREATE
  USER_DELETE USER_PASSWORD_RESET USER_UPDATE VEHICLE_CREATE VEHICLE_DELETE
  VEHICLE_DOCUMENT_UPLOAD VEHICLE_INSPECTION_STEP VEHICLE_INVOICE_APPROVE
  VEHICLE_INVOICE_CREATE VEHICLE_INVOICE_FILE VEHICLE_INVOICE_PAY VEHICLE_INVOICE_REJECT
  VEHICLE_MAINTENANCE_CONFIG VEHICLE_MAINTENANCE_RECORD VEHICLE_ODOMETER_BULK
  VEHICLE_ODOMETER_CORRECT VEHICLE_ODOMETER_UPDATE VEHICLE_RESTORE VEHICLE_UPDATE
  VOUCHER_APPROVE VOUCHER_CREATE VOUCHER_PAY VOUCHER_PROOF VOUCHER_REJECT
`.trim().split(/\s+/);

const TABLES = `
  users settings investors vehicles instructors courses quota_allocations students enrollments
  training_schedules schedule_participants exam_sessions exam_candidates financial_transactions
  documents online_admissions training_classes admission_campuses campus_training_classes
  rule_versions vehicle_odometer_logs vehicle_maintenance_records role_permission_overrides
  rbac_state org_units org_unit_members resolutions governance_tasks user_permission_overrides
  custom_roles org_unit org_unit_member resolution governance_task governance import audit_logs schedule_plans
`.trim().split(/\s+/);

const COLUMNS = `
  code short_name name address phone is_active sort_order campus_code training_class_code
  online_enabled license_class start_date end_date target_students program_snapshot training_plan
  report1_status report1_submitted_at quota_locked status rule_version_id label description
  scope_kind baseline_permissions source_role_code category course_id title file_key file_size meta
  student_id investor_id instructor_id contact_instructor_id health_check_date workflow_step
  documents progress cert_no report2_sent satisfaction_score existing_license_class
  existing_license_no existing_license_issued_at existing_license_expires_at session_id
  enrollment_id sbd exam_parts scores retained_results fee_amount fee_paid result_status
   rule_snapshot identity_status identity_reason identity_checked_by identity_checked_at digital suggested_cert_no
   session_type exam_date reg_date location tx_type direction amount payment_method
  paid_by ref_type ref_id approval_status details content assigner_user_id assignee_user_id
  org_unit_id resolution_id assigned_date due_date progress_note result completed_at full_name
  instructor_type vehicle_id cert_expires_at has_zalo employment_type hired_at history compliance
  email id_number carryover_quota joined_at note date_of_birth gender cccd_number cccd_issued_at
  cccd_issued_place declared_safe_km referrer applicant_note review_note reviewed_by reviewed_at
  intake_code ip_address user_agent user_id raci domain kind parent_id leader_user_id mission
  display_order points prev_remainder allocated_slots submitted_slots next_remainder
  points_by_class number issued_date owner_user_id role_code permission effect reason rule_type
  version_code effective_from effective_to source_class payload legal_ref schedule_id result_meta
  setting_key setting_value birth_year ekyc_info violations cccd_address_changed legal_basis min_age
  seniority_years safe_km training_days allowed_existing_classes exam_condition tuition_fee
  short_label vehicle_desc duration_label curriculum_desc schedule_type start_at end_at username
  password_hash role linked_entity_id extra_permissions must_change_pwd performed_at km_at_service
  work_content cost invoice_id km recorded_at source previous_km plate_number ownership_type
  permit_no permit_expires_at inspection_expires_at insurance_expires_at rental_expires_at dat_imei
  dat_status inspection_step current_km km_updated_at maintenance_interval_km maintenance_warn_km
  last_service_km last_service_at deleted_at plan_id auto_vehicle_id days_per_student
  cabin_count shifts
`.trim().split(/\s+/);

describe('nhãn tiếng Việt của nhật ký', () => {
  it('mọi thao tác, bảng và cột máy chủ ghi đều có nhãn', () => {
    expect(ACTIONS.filter((code) => actionLabel(code) === code)).toEqual([]);
    expect(TABLES.filter((code) => tableLabel(code) === code)).toEqual([]);
    expect(COLUMNS.filter((code) => fieldLabel(code) === code)).toEqual([]);
  });

  it('hai thao tác khác nhau không trùng nhãn trong ô lọc', () => {
    const labels = ACTIONS.map(actionLabel);
    expect(labels.filter((label, index) => labels.indexOf(label) !== index)).toEqual([]);
  });
});

describe('dòng nhật ký dễ đọc', () => {
  const lines = (entry: AuditLogEntry) => entryChanges(entry).map(changeSentence);

  it('đổi cài đặt chỉ nêu mục thật sự đổi, không in JSON', () => {
    const entry: AuditLogEntry = {
      action: 'UPDATE',
      entity_type: 'settings',
      entity_label: 'center.info',
      changes: [
        {
          field: 'setting_value',
          old: { name: 'Trung tâm A', slogan: 'Cũ', faculties: [], board: [{ x: 1 }] },
          new: {
            name: 'Trung tâm A',
            slogan: 'Mới',
            faculties: [{ name: 'Khoa Ô tô' }, { name: 'Khoa Cơ khí' }],
            board: [{ x: 2 }],
          },
        },
      ],
    };
    expect(entryTarget(entry)).toEqual({ type: 'Cài đặt', name: 'Thông tin trung tâm' });
    expect(lines(entry)).toEqual([
      'Khẩu hiệu: Cũ → Mới',
      'Khoa: — → Khoa Ô tô, Khoa Cơ khí',
      'Ban lãnh đạo: đã sửa nội dung',
    ]);
  });

  it('nêu hạng của định mức, gom ô con chưa có nhãn, giấu ô kỹ thuật', () => {
    expect(
      lines({
        changes: [
          { field: 'id', old: null, new: 'x' },
          { field: 'setting_value', old: { B: { km: 700 } }, new: { B: { km: 810 } } },
          { field: 'documents', old: { a1: 1, b2: 1 }, new: { a1: 2, b2: 2 } },
        ] as unknown as AuditLogEntry['changes'],
      }),
    ).toEqual(['Số km (hạng B): 700 → 810', 'Giấy tờ: đã sửa 2 mục']);
  });

  it('số bị che ghi rõ là đã che; chỉ dòng đã "Xem đủ" mới hiện số thật', () => {
    const masked: AuditLogEntry = { changes: [{ field: 'phone', old: undefined, new: '***' }] };
    expect(lines(masked)).toEqual(['Điện thoại: — → (đã che)']);
    expect(hasMaskedChange(masked)).toBe(true);
    expect(hasMaskedChange({ changes: [{ field: 'password_hash', new: '***' }] })).toBe(false);

    const full: AuditLogEntry = { changes: [{ field: 'phone', new: '0900000001' }] };
    expect(lines(full)).toEqual(['Điện thoại: — → …0001']);
    expect(entryChanges(full, true).map(changeSentence)).toEqual(['Điện thoại: — → 0900000001']);
  });

  it('đăng nhập gắn với tài khoản, không hiện nguồn khó hiểu', () => {
    const entry: AuditLogEntry = { action: 'LOGIN', user_name: 'Nguyễn Văn A', source: 'public' };
    expect(entryTarget(entry)).toEqual({ type: 'Tài khoản', name: 'Nguyễn Văn A' });
    expect(entrySource(entry)).toBe('');
  });
});
