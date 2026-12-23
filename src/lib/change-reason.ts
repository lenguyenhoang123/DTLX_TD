import { useSyncExternalStore } from 'react';
import { ApiError } from '@/lib/api-error';

/**
 * Hàng đợi hộp "Lý do thay đổi" dùng chung. Lớp gọi API (custom-instance)
 * đẩy yêu cầu vào đây khi gặp 428 REASON_REQUIRED; hộp thoại gắn một lần ở
 * gốc ứng dụng lấy yêu cầu đầu hàng và trả lời. Nhiều yêu cầu cùng lúc xếp
 * hàng, lần lượt hỏi từng cái, không mở chồng.
 */

export const CHANGE_REASON_HEADER = 'X-Change-Reason';
export const MAX_CHANGE_REASON_LENGTH = 500;

export interface ChangeReasonChange {
  field?: string;
  old?: unknown;
  new?: unknown;
}

export interface ChangeReasonDetails {
  entity_type?: string;
  entity_id?: string;
  entity_label?: string;
  action?: string;
  changes?: ChangeReasonChange[];
}

export interface ChangeReasonPrompt {
  id: number;
  details: ChangeReasonDetails;
}

/**
 * Lỗi riêng khi người dùng bấm Huỷ: request bị từ chối nhưng biểu mẫu phải
 * giữ nguyên dữ liệu và không hiện toast lỗi đỏ.
 */
export class ChangeReasonCancelledError extends ApiError {
  constructor() {
    super({ code: 'CHANGE_REASON_CANCELLED', message: 'Đã huỷ nhập lý do thay đổi.' });
    this.name = 'ChangeReasonCancelledError';
  }
}

export function isChangeReasonCancelled(error: unknown): boolean {
  if (error instanceof ChangeReasonCancelledError) return true;
  return error instanceof ApiError && error.code === 'CHANGE_REASON_CANCELLED';
}

interface PendingReason {
  prompt: ChangeReasonPrompt;
  resolve: (reason: string) => void;
  reject: (error: ChangeReasonCancelledError) => void;
}

let sequence = 0;
const queue: PendingReason[] = [];
let current: PendingReason | null = null;
let snapshot: ChangeReasonPrompt | null = null;
const listeners = new Set<() => void>();

function publish() {
  snapshot = current?.prompt ?? null;
  listeners.forEach((listener) => listener());
}

function showNext() {
  current = queue.shift() ?? null;
  publish();
}

function normalizeDetails(details?: ChangeReasonDetails): ChangeReasonDetails {
  if (!details || typeof details !== 'object') return {};
  return {
    ...details,
    action: typeof details.action === 'string' ? details.action.toUpperCase() : details.action,
    changes: Array.isArray(details.changes) ? details.changes : [],
  };
}

/** Mở hộp lý do; trả về lý do đã nhập, hoặc từ chối bằng ChangeReasonCancelledError. */
export function requestChangeReason(details?: ChangeReasonDetails): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    queue.push({
      prompt: { id: ++sequence, details: normalizeDetails(details) },
      resolve,
      reject,
    });
    if (!current) showNext();
  });
}

/** Gửi lý do cho hộp đang mở; lý do chỉ có khoảng trắng thì bỏ qua (trả false). */
export function submitChangeReason(reason: string): boolean {
  const value = reason.trim().slice(0, MAX_CHANGE_REASON_LENGTH);
  if (!current || !value) return false;
  const entry = current;
  showNext();
  entry.resolve(value);
  return true;
}

/** Huỷ hộp đang mở; request tương ứng bị từ chối, hộp kế tiếp (nếu có) mở tiếp. */
export function cancelChangeReason(): void {
  if (!current) return;
  const entry = current;
  showNext();
  entry.reject(new ChangeReasonCancelledError());
}

/** Mã hoá lý do để gửi trong header X-Change-Reason. */
export function encodeChangeReason(reason: string): string {
  return encodeURIComponent(reason.trim().slice(0, MAX_CHANGE_REASON_LENGTH));
}

export function pendingChangeReasonCount(): number {
  return queue.length + (current ? 1 : 0);
}

export function subscribeChangeReason(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getChangeReasonPrompt(): ChangeReasonPrompt | null {
  return snapshot;
}

export function useChangeReasonPrompt(): ChangeReasonPrompt | null {
  return useSyncExternalStore(subscribeChangeReason, getChangeReasonPrompt, () => null);
}
