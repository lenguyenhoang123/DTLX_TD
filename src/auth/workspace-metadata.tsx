import { Loading } from '@/components/shared/Feedback';
import { useLogout } from '@/hooks/use-auth';
import type { useVerifiedWorkspace } from './use-verified-workspace';

export function WorkspaceMetadataStatus({state}: {state:ReturnType<typeof useVerifiedWorkspace>}) {
  const logout = useLogout();
  if (state.query.isPending || (state.model && !state.synced)) return <Loading label="Đang xác minh mô hình tổ chức và quyền truy cập..." />;
  return <section className="mx-auto my-12 max-w-lg rounded-xl border bg-white p-6" role="alert">
    <h1 className="text-lg font-semibold">Chưa xác minh được mô hình tổ chức</h1>
    <p className="my-3 text-sm">Không thể tải thông tin hợp lệ từ API /meta/organization. Hệ thống không tự chuyển sang menu trung tâm độc lập.</p>
    <div className="flex gap-3"><button type="button" onClick={()=>void state.query.refetch()} className="rounded border px-3 py-2">Thử lại</button><button type="button" onClick={()=>void logout()} className="rounded border px-3 py-2">Đăng xuất</button></div>
  </section>;
}