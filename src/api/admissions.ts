import { useMutation, useQuery } from '@tanstack/react-query';
import { customInstance } from '@/api/mutator/custom-instance';
import type { PublicTrainingPrograms } from '@/configs/center-info';
import type {
  AdmissionCampus,
  AdmissionDocSpec,
  AdmissionHistoryEntry,
  AdmissionListPayload,
  AdmissionSummaryCounts,
  DocEntry,
  DocFileItem,
  EligibilityEvaluation,
  OnlineAdmission,
  OnlineAdmissionStatus,
  PublicAdmissionCatalog,
  PublicAdmissionLookup,
  PublicAdmissionReceipt,
  PublicCatalogCourse,
  PublicDocSlotStatus,
  ReviewAdmissionRequest,
  ReviewAdmissionRequestAction,
  TrainingClass,
  UpsertAdmissionCampusRequest,
  UpsertTrainingClassRequest,
} from '@/api/models';
import type { ListOnlineAdmissionsParams as GeneratedListParams } from '@/api/models';

// Domain types — re-exported from generated Orval models so the hand-written
// hooks below can never drift from docs/openapi.yaml.
export type ApiAdmissionStatus = OnlineAdmissionStatus;
export type ApiReviewAction = ReviewAdmissionRequestAction;
export type ApiAdmissionCampus = AdmissionCampus;
export type ApiUpsertAdmissionCampusRequest = UpsertAdmissionCampusRequest;
export type ApiAdmissionDocSpec = AdmissionDocSpec;
export type ApiAdmissionHistoryEntry = AdmissionHistoryEntry;
export type ApiTrainingClass = TrainingClass;
export type ApiUpsertTrainingClassRequest = UpsertTrainingClassRequest;
export type ApiEligibilityEvaluation = EligibilityEvaluation;
export type ApiPublicCatalogCourse = PublicCatalogCourse;
export type ApiPublicAdmissionCatalog = PublicAdmissionCatalog & {
  training_programs?: PublicTrainingPrograms;
};
export type ApiPublicAdmissionReceipt = PublicAdmissionReceipt;
export type ApiPublicDocSlotStatus = PublicDocSlotStatus;
export type ApiPublicAdmissionLookup = PublicAdmissionLookup;
export type ApiAdmissionDocFileItem = DocFileItem;
export type ApiAdmissionDocEntry = DocEntry;
export type ApiOnlineAdmission = OnlineAdmission;
export type ApiAdmissionSummaryCounts = AdmissionSummaryCounts;
export type ApiAdmissionListPayload = AdmissionListPayload;
export type ApiReviewAdmissionRequest = ReviewAdmissionRequest;

export interface ListOnlineAdmissionsParams {
  page?: number;
  per_page?: number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  status?: string;
  campus_code?: string;
  training_class_code?: string;
  course_id?: string;
  /** Chỉ hồ sơ tồn quá 3 ngày (PENDING/SUPPLEMENTED tạo trước hơn 3 ngày). */
  overdue?: boolean;
}

// Compile-time check: generated list params must stay assignable to the
// hand-written shape consumers use (catch if a key is dropped upstream).
const _paramsCheck: ListOnlineAdmissionsParams = {} as GeneratedListParams;
void _paramsCheck;

// ==================== PUBLIC ENDPOINTS ====================

export const PUBLIC_ADMISSION_CATALOG_KEY = ['/api/v1/public/admissions/catalog'] as const;

export const getPublicAdmissionCatalog = (signal?: AbortSignal) =>
  customInstance<{ data: ApiPublicAdmissionCatalog }>({
    url: '/api/v1/public/admissions/catalog',
    method: 'GET',
    signal,
  });

export function usePublicAdmissionCatalog(enabled = true) {
  return useQuery({
    queryKey: PUBLIC_ADMISSION_CATALOG_KEY,
    queryFn: ({ signal }) => getPublicAdmissionCatalog(signal),
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}

export const submitOnlineAdmission = (formData: FormData) =>
  customInstance<{ data: ApiPublicAdmissionReceipt }>({
    url: '/api/v1/public/admissions',
    method: 'POST',
    data: formData,
  });

export function useSubmitOnlineAdmission() {
  return useMutation({
    mutationFn: (formData: FormData) => submitOnlineAdmission(formData),
  });
}

export const lookupOnlineAdmission = (
  code: string,
  cccdLast4: string,
  signal?: AbortSignal,
) =>
  customInstance<{ data: ApiPublicAdmissionLookup }>({
    url: '/api/v1/public/admissions/lookup',
    method: 'GET',
    params: { code, cccd_last4: cccdLast4 },
    signal,
  });

export const supplementOnlineAdmission = (code: string, formData: FormData) =>
  customInstance<{ data: ApiPublicAdmissionLookup }>({
    url: `/api/v1/public/admissions/${encodeURIComponent(code)}/supplement`,
    method: 'POST',
    data: formData,
  });

export function useSupplementOnlineAdmission() {
  return useMutation({
    mutationFn: ({ code, formData }: { code: string; formData: FormData }) =>
      supplementOnlineAdmission(code, formData),
  });
}

// ==================== PROTECTED STAFF ENDPOINTS ====================

export const ADMISSIONS_LIST_KEY = '/api/v1/admissions';
export const ADMISSION_CLASSES_KEY = '/api/v1/admissions/classes';
export const ADMISSION_CAMPUSES_KEY = '/api/v1/admissions/campuses';

export function useListOnlineAdmissions(params: ListOnlineAdmissionsParams, enabled = true) {
  return useQuery({
    queryKey: [ADMISSIONS_LIST_KEY, params] as const,
    queryFn: ({ signal }) =>
      customInstance<{ data: ApiAdmissionListPayload }>({
        url: ADMISSIONS_LIST_KEY,
        method: 'GET',
        params,
        signal,
      }),
    enabled,
  });
}

export function useGetOnlineAdmission(id: string | null) {
  return useQuery({
    queryKey: [ADMISSIONS_LIST_KEY, id] as const,
    queryFn: ({ signal }) =>
      customInstance<{ data: ApiOnlineAdmission }>({
        url: `${ADMISSIONS_LIST_KEY}/${id}`,
        method: 'GET',
        signal,
      }),
    enabled: Boolean(id),
  });
}

export const getOnlineAdmissionDocumentUrl = (
  id: string,
  docType: string,
  view = true,
) =>
  customInstance<{ data: { url: string; expires_in: number } }>({
    url: `${ADMISSIONS_LIST_KEY}/${id}/documents/${encodeURIComponent(docType)}/download`,
    method: 'GET',
    params: { view: view ? '1' : '0' },
  });

export function useReviewOnlineAdmission() {
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ApiReviewAdmissionRequest }) =>
      customInstance<{ data: ApiOnlineAdmission }>({
        url: `${ADMISSIONS_LIST_KEY}/${id}/review`,
        method: 'PATCH',
        data,
      }),
  });
}

export function useListTrainingClasses(
  params?: { active_only?: boolean; online_only?: boolean },
  enabled = true,
) {
  return useQuery({
    queryKey: [ADMISSION_CLASSES_KEY, params ?? {}] as const,
    queryFn: ({ signal }) =>
      customInstance<{ data: ApiTrainingClass[] }>({
        url: ADMISSION_CLASSES_KEY,
        method: 'GET',
        params,
        signal,
      }),
    enabled,
  });
}

export function useUpsertTrainingClass() {
  return useMutation({
    mutationFn: ({
      code,
      data,
    }: {
      code: string;
      data: ApiUpsertTrainingClassRequest;
    }) =>
      customInstance<{ data: ApiTrainingClass }>({
        url: `${ADMISSION_CLASSES_KEY}/${encodeURIComponent(code)}`,
        method: 'PUT',
        data,
      }),
  });
}

export function useListAdmissionCampuses(
  params?: { active_only?: boolean },
  enabled = true,
) {
  return useQuery({
    queryKey: [ADMISSION_CAMPUSES_KEY, params ?? {}] as const,
    queryFn: ({ signal }) =>
      customInstance<{ data: ApiAdmissionCampus[] }>({
        url: ADMISSION_CAMPUSES_KEY,
        method: 'GET',
        params,
        signal,
      }),
    enabled,
  });
}

export function useUpsertAdmissionCampus() {
  return useMutation({
    mutationFn: ({
      code,
      data,
    }: {
      code: string;
      data: ApiUpsertAdmissionCampusRequest;
    }) =>
      customInstance<{ data: ApiAdmissionCampus }>({
        url: `${ADMISSION_CAMPUSES_KEY}/${encodeURIComponent(code)}`,
        method: 'PUT',
        data,
      }),
  });
}

export function useDeleteAdmissionCampus() {
  return useMutation({
    mutationFn: (code: string) =>
      customInstance<{ data: { deleted: boolean } }>({
        url: `${ADMISSION_CAMPUSES_KEY}/${encodeURIComponent(code)}`,
        method: 'DELETE',
      }),
  });
}

export function useSetCampusTrainingClass() {
  return useMutation({
    mutationFn: ({
      campusCode,
      classCode,
      onlineEnabled,
    }: {
      campusCode: string;
      classCode: string;
      onlineEnabled: boolean;
    }) =>
      customInstance<{ data: ApiAdmissionCampus }>({
        url: `${ADMISSION_CAMPUSES_KEY}/${encodeURIComponent(campusCode)}/classes/${encodeURIComponent(classCode)}`,
        method: 'PUT',
        data: { online_enabled: onlineEnabled },
      }),
  });
}
