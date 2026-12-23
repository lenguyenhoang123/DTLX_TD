import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Đọc một tham số deep-link trên URL (ví dụ `?student=<id>`), giao giá trị
 * cho màn hình mở đúng hồ sơ rồi xoá tham số khỏi URL để tải lại không mở
 * lại lần nữa.
 */
export function useDeepLinkParam(param: string, onValue: (value: string) => void): void {
  const [searchParams, setSearchParams] = useSearchParams();
  const value = searchParams.get(param);
  useEffect(() => {
    if (!value) return;
    onValue(value);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(param);
        return next;
      },
      { replace: true },
    );
  }, [param, value, onValue, setSearchParams]);
}
