import type { AxiosRequestConfig } from 'axios';
import { SettingKey } from '@/api/models/settingKey';
import { apiClient } from '@/lib/axios';
import { ApiError, toApiError } from '@/lib/api-error';
import { beginActionProgress, endActionProgress } from '@/lib/action-progress';
import {
  CHANGE_REASON_HEADER,
  encodeChangeReason,
  requestChangeReason,
  type ChangeReasonDetails,
} from '@/lib/change-reason';
import { parseIfMatch } from '@/lib/if-match';
import { notifyVersionConflict } from '@/lib/version-conflict';

function isReasonRequired(error: ApiError): boolean {
  return error.status === 428 || error.code === 'REASON_REQUIRED';
}

function isVersionConflict(error: ApiError): boolean {
  return error.status === 409 && error.code === 'VERSION_CONFLICT';
}

function reasonDetails(error: ApiError): ChangeReasonDetails {
  return error.details && typeof error.details === 'object'
    ? (error.details as ChangeReasonDetails)
    : {};
}

function versionConflictDetails(error: ApiError, headers: Record<string, unknown>, url?: string) {
  const details = reasonDetails(error);
  const sent = parseIfMatch(headers['If-Match']);
  const entityType = details.entity_type ?? sent?.entity;
  const setting = entityType === 'settings' ? url?.match(/^\/api\/v1\/settings\/([^/]+)$/)?.[1] : undefined;
  return {
    entityType,
    entityId: details.entity_id ?? sent?.id,
    entityLabel: details.entity_label,
    settingKey: setting === 'logo' ? SettingKey.centerinfo : Object.values(SettingKey).find((key) => key === setting),
  };
}

// Orval mutator: returns the raw `{data, meta}` envelope (matching the
// generated response types) and always rejects with a normalised
// ApiError. `options.signal` wires TanStack Query cancellation; do not
// set a default JSON Content-Type — multipart uploads carry their own.
//
// YC-22: đây là MỘT chỗ xử lý lý do/xung đột cho mọi request ghi.
// 428 REASON_REQUIRED → mở hộp lý do dùng chung (tắt lớp phủ đang xử lý),
// rồi gửi lại ĐÚNG request đó một lần với header X-Change-Reason.
// 409 VERSION_CONFLICT → báo xung đột (khác 409 CONFLICT trùng mã cũ).
export const customInstance = async <T>(
  config: AxiosRequestConfig,
  options?: AxiosRequestConfig,
): Promise<T> => {
  const request = {
    ...config,
    ...options,
    signal: options?.signal ?? config.signal,
    headers: { ...config.headers, ...options?.headers },
  };
  const progress = /^(POST|PUT|PATCH|DELETE)$/i.test(request.method ?? '') &&
    !/\/auth\//.test(request.url ?? '')
    ? beginActionProgress()
    : undefined;
  try {
    try {
      const response = await apiClient.request<T>(request);
      return response.data;
    } catch (error) {
      const apiError = toApiError(error);
      if (!isReasonRequired(apiError)) {
        if (isVersionConflict(apiError)) notifyVersionConflict(versionConflictDetails(apiError, request.headers, request.url));
        throw apiError;
      }
      // Hộp lý do mở: tắt lớp phủ "đang xử lý" trong lúc chờ người dùng.
      endActionProgress(progress);
      const reason = await requestChangeReason(reasonDetails(apiError));
      const retry = {
        ...request,
        headers: {
          ...request.headers,
          [CHANGE_REASON_HEADER]: encodeChangeReason(reason),
        },
      };
      try {
        const response = await apiClient.request<T>(retry);
        return response.data;
      } catch (retryError) {
        const retryApiError = toApiError(retryError);
        if (isReasonRequired(retryApiError)) {
          // Không gửi lại quá một lần: vẫn 428 thì báo lỗi cho người dùng.
          throw new ApiError({
            status: retryApiError.status,
            code: 'REASON_REQUIRED',
            message: 'Máy chủ vẫn yêu cầu lý do sau khi đã gửi. Vui lòng thử lại.',
            details: retryApiError.details,
            requestId: retryApiError.requestId,
          });
        }
        if (isVersionConflict(retryApiError))
          notifyVersionConflict(versionConflictDetails(retryApiError, request.headers, request.url));
        throw retryApiError;
      }
    }
  } finally {
    endActionProgress(progress);
  }
};
