import axios, { type InternalAxiosRequestConfig } from 'axios';
import { appConfig } from '@/configs/base';
import { toApiError } from '@/lib/api-error';
import { useAuthStore } from '@/stores/auth';
import { terminateSession } from '@/auth/lifecycle';
import { refreshSession } from '@/auth/refresh';
import { accessTokenExpiring, getStoredSession } from '@/auth/session';

/** Shared axios instance — single place for base URL, timeout,
 *  bearer token attachment, envelope/error normalisation and the
 *  single-flight 401 → refresh → retry-once flow. */
export const apiClient = axios.create({
  baseURL: appConfig.apiBaseUrl || undefined,
  timeout: appConfig.apiTimeout,
});

type RetriableConfig = InternalAxiosRequestConfig & { __retried401?: boolean };

// login/refresh and public endpoints carry no bearer tokens — never attach
// Authorization and never trigger the refresh flow from them.
const OPEN_AUTH_RE = /\/api\/v1\/(auth\/(login|refresh)|public\/)/;
// change-password returns 401 for a wrong CURRENT password — that is
// a form error, not an expired session, so it must not retry/terminate.
const NO_RETRY_RE = /\/api\/v1\/(auth\/(login|refresh|change-password)|public\/)/;

apiClient.interceptors.request.use(async (config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.timeout = Math.max(config.timeout ?? 0, 180_000);
  }
  if (OPEN_AUTH_RE.test(config.url ?? '')) return config;
  let session = getStoredSession();
  if (session && accessTokenExpiring(session)) {
    try {
      session = await refreshSession();
    } catch (error) {
      terminateSession('expired');
      return Promise.reject(toApiError(error));
    }
  }
  if (session) config.headers.set('Authorization', 'Bearer ' + session.accessToken);
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const apiError = toApiError(error);
    const config = (axios.isAxiosError(error) ? error.config : undefined) as
      | RetriableConfig
      | undefined;
    const url = config?.url ?? '';

    if (apiError.status === 401 && !NO_RETRY_RE.test(url)) {
      const canRetry =
        config && !config.__retried401 && !!getStoredSession()?.refreshToken;
      if (canRetry) {
        config.__retried401 = true;
        try {
          const session = await refreshSession();
          config.headers.set('Authorization', 'Bearer ' + session.accessToken);
          return apiClient.request(config);
        } catch (refreshError) {
          terminateSession('expired');
          return Promise.reject(toApiError(refreshError));
        }
      }
      // No refresh token or already retried → end the session.
      if (getStoredSession() || useAuthStore.getState().status === 'authenticated')
        terminateSession('expired');
    }
    return Promise.reject(apiError);
  },
);
