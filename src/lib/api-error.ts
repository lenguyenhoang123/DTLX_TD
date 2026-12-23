import axios from 'axios';
import type { FieldError } from '@/api/models';

/**
 * Normalized API error. `code` follows the backend envelope
 * (`error.code`); NETWORK_ERROR / TIMEOUT / UNKNOWN are client-side.
 * PASSWORD_CHANGE_REQUIRED is returned as a 403 code by the backend
 * (docs/FE_INTEGRATION §5).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;
  readonly isNetwork: boolean;
  readonly isTimeout: boolean;

  constructor(init: {
    status?: number;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
    isNetwork?: boolean;
    isTimeout?: boolean;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status ?? 0;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId;
    this.isNetwork = init.isNetwork ?? false;
    this.isTimeout = init.isTimeout ?? false;
  }
}

const STATUS_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  428: 'REASON_REQUIRED',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
};

function requestIdHeader(headers: unknown): string | undefined {
  if (!headers || typeof headers !== 'object') return undefined;
  const h = headers as { get?: (k: string) => unknown } & Record<string, unknown>;
  const value = typeof h.get === 'function' ? h.get('x-request-id') : h['x-request-id'];
  return typeof value === 'string' && value ? value : undefined;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const body = error.response?.data as
      | { error?: { code?: string; message?: string; details?: unknown; request_id?: string } }
      | undefined;
    const env = body?.error;
    const isTimeout = error.code === 'ECONNABORTED';
    const code =
      env?.code ||
      (status === 0 ? (isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR') : STATUS_CODES[status]) ||
      'UNKNOWN';
    return new ApiError({
      status,
      code,
      message: env?.message || error.message || 'Request failed',
      details: env?.details,
      requestId: env?.request_id || requestIdHeader(error.response?.headers),
      isNetwork: status === 0 && !isTimeout,
      isTimeout,
    });
  }
  return new ApiError({
    code: 'UNKNOWN',
    message: error instanceof Error ? error.message : 'Unexpected error',
  });
}

/** Field-level messages for VALIDATION_FAILED responses. The backend
 * emits two shapes: an array of {field,message} for request-body
 * binding errors, and a {field: message} map for business-validation
 * errors (e.g. role/linked_entity checks). */
export function validationDetails(error: unknown): FieldError[] {
  const err = toApiError(error);
  const d = err.details;
  if (Array.isArray(d)) return d as FieldError[];
  if (d && typeof d === 'object') {
    return Object.entries(d as Record<string, unknown>).map(([field, message]) => ({
      field,
      message: String(message),
    }));
  }
  return [];
}

/** Normalize backend field names (e.g. "Username", "NewPassword") to
 * the snake_case keys used in forms. */
export function normalizeFieldName(field: string): string {
  const snake = field
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
  return snake;
}
