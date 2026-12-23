import { QueryClient } from '@tanstack/react-query';
export const queryClient = new QueryClient({
  // refetchOnMount 'always': remount luôn lấy data mới — tránh hiện
  // data cũ sau khi sửa ở màn khác trong cửa sổ staleTime 5 phút.
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnMount: 'always',
      retry: 1,
      staleTime: 5 * 60 * 1000,
    },
  },
});
