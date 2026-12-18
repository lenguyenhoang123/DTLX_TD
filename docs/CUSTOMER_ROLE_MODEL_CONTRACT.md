# Customer role/model contract — DTLX360
Sources: DTLX360-DanhSachTaiKhoan (1).docx V5, pp. 2–5; index(6).html effective NAV (2323–2342, 2637–2639, 2851), 17 Dec 2026.

## Model boundaries from the document
- INDEPENDENT: 12 roles, including OWNER. SCHOOL_ATTACHED: 19 roles, 11 shared + 8 school-specific; OWNER is excluded.
- The DOCX describes the DEV state at the time of publication, not proof of the current API response.
- Existing BE role registry has 20 defined roles and intentionally returns all 20 in ActiveRoles/AssignableRoles regardless of model. This differs from the customer DOCX model contract. Do not silently change authorization or lock out users in an existing deployment.
- org.model also controls finance approval topology and student workflow. Settings transition guard rejects switches on a populated database without approved migration policy. Do not bypass it or infer the model from a username.

## Canonical role crosswalk (school UI)
| Role code | HTML role | First HTML menu |
|---|---|---|
| BOARD_CHAIRMAN | hdt_ct | hdtruong |
| BOARD_MEMBER | hdt_tv | hdtruong |
| PRINCIPAL | hieutruong | bgh |
| VICE_PRINCIPAL | pht | bgh |
| ACADEMIC_DEPARTMENT | p_dt | cocau |
| INSPECTION_STAFF | p_tt | cocau |
| DIRECTOR | bgd | trungtam |
| TRAINING_DIRECTOR | daotao | trungtam |
| ADMISSIONS_STAFF | tuyensinh | hosoonline |
| DOCUMENT_STAFF | hoso | quytrinh |
| TEACHER_LEADER | totruong | giaovien |
| TECHNICIAN | kythuat | xetxe |
| EXAM_STAFF | sathach | sathach |
| ADMIN_STAFF | nhanvien | canhbao |
| ACCOUNTANT | ketoan | taichinh |
| INVESTOR | nhadautu | nhom |
| TEACHER | giaovien | homnay |
| STUDENT | hocvien | tiendo |
| SYSTEM_ADMIN | quantri | cocau |

Actual data scope and effective permissions come from authenticated BE metadata; HTML menu visibility is not permission authorization. BOARD roles aggregate; PRINCIPAL school-level; VICE_PRINCIPAL campus-restricted; portals require linked entities; extra board/owner rights remain per-user. School council belongs only to BOARD_CHAIRMAN, BOARD_MEMBER and PRINCIPAL as a shared parent page with embedded resolution register.

## Verification status
FE SCHOOL_HTML_MENUS already contains 19 school-role definitions. BE role definitions declare model membership, but current runtime intentionally allows all 20. Live localhost model has not been authenticated or verified in this run. No database/configuration/permission change, no production access, no commit/push/deploy. Use an isolated SCHOOL_ATTACHED QA deployment to validate all 19 role menus and prioritize 64 menu occurrences across six roles. Do not interpret unit test results as acceptance. A populated DEV model migration or restoration of model-specific role activation requires explicit scope/approval and migration policy.
