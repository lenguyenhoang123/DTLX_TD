import { useState } from 'react';
import { Field, Input } from '@/components/shared/Field';
import { type JsonMap, type FormProps, stripEmpty } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';
import { canCreateSetting } from '@/components/features/admin/settings/setting-write';
import { getGetSettingQueryKey, useUploadCenterLogo } from '@/api/endpoints/settings/settings';
import { PUBLIC_ADMISSION_CATALOG_KEY } from '@/api/admissions';
import { appConfig } from '@/configs/base';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';

const textareaCls =
  'w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none';

export function CenterInfoForm({ initial, onSave, pending, canManage, ifMatch }: FormProps) {
  const [v, setV] = useState<JsonMap>(initial);
  const [err, setErr] = useState('');
  // Logo upload — POST /settings/logo ghi thẳng center.info phía
  // server; cập nhật lại v.logo_file_key để lần Lưu sau không mất key.
  const uploadLogo = useUploadCenterLogo({ request: { headers: ifMatch?.header } });
  const [logoMsg, setLogoMsg] = useState('');
  const [logoVer, setLogoVer] = useState(0);
  const [uploading, setUploading] = useState(false);
  const busy = pending || uploading;
  const onPickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy || !canManage) return;
    setLogoMsg('');
    setUploading(true);
    try {
      if (!ifMatch?.header && !(await canCreateSetting('center.info', 'Thông tin trung tâm'))) return;
      const response = await uploadLogo.mutateAsync({ data: { file } });
      const queryKey = getGetSettingQueryKey('center.info');
      await queryClient.cancelQueries({ queryKey, exact: true });
      ifMatch?.adopt(response.data?.version, response.data?.id);
      queryClient.setQueryData(queryKey, response);
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/settings'] });
      void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
      const key = response.data?.value?.logo_file_key;
      if (typeof key === 'string' && key) setV((o) => ({ ...o, logo_file_key: key }));
      setLogoVer((n) => n + 1);
      setLogoMsg('Đã lưu logo.');
    } catch (error) {
      setLogoMsg(getErrorMessage(error));
    } finally {
      setUploading(false);
    }
  };
  const f = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((o) => ({ ...o, [k]: e.target.value }));
  // List fields: textarea một dòng = một mục → []string; dòng trống
  // bị lọc khi lưu.
  const flist = (k: string) => ({
    value: Array.isArray(v[k]) ? (v[k] as string[]).join('\n') : '',
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) =>
      setV((o) => ({ ...o, [k]: e.target.value.split('\n') })),
    disabled: !canManage,
    className: textareaCls,
    rows: 4,
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !canManage) return;
    if (!String(v.name ?? '').trim()) {
      setErr('Tên trung tâm là bắt buộc.');
      return;
    }
    setErr('');
    const cleaned = Object.fromEntries(
      Object.entries(v).map(([k, x]) => [
        k,
        Array.isArray(x)
          ? x.map((s) => String(s).trim()).filter(Boolean)
          : x,
      ]),
    );
    onSave(stripEmpty(cleaned));
  };
  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên trung tâm" required>
          <Input value={String(v.name ?? '')} onChange={f('name')} disabled={!canManage} />
        </Field>
        <Field label="Đơn vị chủ quản">
          <Input
            value={String(v.parent_org ?? '')}
            onChange={f('parent_org')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
        </Field>
        <Field label="Điện thoại">
          <Input value={String(v.phone ?? '')} onChange={f('phone')} disabled={!canManage} />
        </Field>
        <Field label="Email">
          <Input value={String(v.email ?? '')} onChange={f('email')} disabled={!canManage} />
        </Field>
        <Field label="Địa chỉ">
          <Input value={String(v.address ?? '')} onChange={f('address')} disabled={!canManage} />
        </Field>
        <Field
          label="Logo"
          hint="JPEG/PNG/WebP ≤ 2 MB — hiển thị trên banner trang đăng nhập và tuyển sinh. Lưu ngay khi chọn file."
          className="sm:col-span-2"
        >
          <div className="flex items-center gap-3">
            {v.logo_file_key ? (
              <img
                src={`${appConfig.apiBaseUrl}/api/v1/public/logo?v=${logoVer}`}
                alt="Logo hiện tại"
                className="h-14 w-14 rounded-full border bg-white object-cover"
              />
            ) : (
              <span className="grid h-14 w-14 place-items-center rounded-full border bg-muted text-[10px] text-muted-foreground">
                Chưa có
              </span>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={!canManage || busy}
              onChange={(e) => void onPickLogo(e)}
              className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:text-primary-foreground"
            />
            {uploading && (
              <span className="text-xs text-muted-foreground">Đang tải lên…</span>
            )}
            {logoMsg && (
              <span className="text-xs text-muted-foreground">{logoMsg}</span>
            )}
          </div>
        </Field>
      </div>

      <fieldset className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
        <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          Thông tin hiển thị trên cổng Tuyển sinh trực tuyến (/tuyen-sinh)
        </legend>
        <p className="text-xs text-muted-foreground">
          Tùy chỉnh thông điệp riêng cho từng trường / trung tâm đào tạo. Nếu để trống số điện thoại
          phòng tuyển sinh, hệ thống sẽ tự lấy theo ô Điện thoại trung tâm ở trên.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Tiêu đề chính trên Banner Tuyển sinh"
            hint="Để trống sẽ dùng tiêu đề mặc định"
          >
            <Input
              value={String(v.admission_headline ?? '')}
              onChange={f('admission_headline')}
              placeholder="VD: Tuyển sinh đào tạo lái xe các hạng A1, B, C1, nâng hạng D"
              disabled={!canManage}
            />
          </Field>
          <Field label="Khẩu hiệu tuyển sinh">
            <Input
              value={String(v.slogan ?? '')}
              onChange={f('slogan')}
              placeholder="VD: Tận tâm – Tin tưởng – Thực tài"
              disabled={!canManage}
            />
          </Field>
          <Field label="Số điện thoại Phòng tuyển sinh">
            <Input
              value={String(v.admission_phones ?? '')}
              onChange={f('admission_phones')}
              placeholder="VD: 02xx xxx xxx · 02xx xxx xxx"
              disabled={!canManage}
            />
          </Field>
          <Field label="Ghi chú thông báo tuyển sinh (cột bên phải)">
            <Input
              value={String(v.admission_note ?? '')}
              onChange={f('admission_note')}
              placeholder="VD: Văn phòng tuyển sinh nhận hồ sơ hằng ngày..."
              disabled={!canManage}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/30 p-4">
        <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-sky-900">
          Thông tin hiển thị trên trang Đăng nhập
        </legend>
        <p className="text-xs text-muted-foreground">
          Nội dung các block thông tin trung tâm ở màn hình đăng nhập. Để trống mục nào sẽ dùng
          nội dung mặc định của hệ thống.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Website trường / trung tâm">
            <Input
              value={String(v.website ?? '')}
              onChange={f('website')}
              placeholder="VD: cdla.edu.vn"
              disabled={!canManage}
            />
          </Field>
          <Field label="Fanpage">
            <Input
              value={String(v.facebook ?? '')}
              onChange={f('facebook')}
              placeholder="VD: fb.com/cdla.edu.vn"
              disabled={!canManage}
            />
          </Field>
          <Field label="Mã số thuế">
            <Input
              value={String(v.tax_code ?? '')}
              onChange={f('tax_code')}
              placeholder="VD: 3602227116"
              disabled={!canManage}
            />
          </Field>
          <Field label="Mã cơ sở đào tạo">
            <Input
              value={String(v.facility_code ?? '')}
              onChange={f('facility_code')}
              placeholder="VD: 75024"
              disabled={!canManage}
            />
          </Field>
          <Field label="Cơ quan quản lý trực tiếp">
            <Input
              value={String(v.authority ?? '')}
              onChange={f('authority')}
              placeholder="VD: Cơ quan chủ quản"
              disabled={!canManage}
            />
          </Field>
          <Field label="Phạm vi đào tạo">
            <Input
              value={String(v.training_scope ?? '')}
              onChange={f('training_scope')}
              placeholder="VD: GPLX: ô tô, mô tô, xe máy chuyên dùng"
              disabled={!canManage}
            />
          </Field>
          <Field label="Phạm vi sát hạch">
            <Input
              value={String(v.exam_scope ?? '')}
              onChange={f('exam_scope')}
              placeholder="VD: Trung tâm sát hạch: ô tô, mô tô"
              disabled={!canManage}
            />
          </Field>
          <Field label="Điện thoại tuyển sinh (block ứng dụng)">
            <Input
              value={String(v.enrollment_phones ?? '')}
              onChange={f('enrollment_phones')}
              placeholder="VD: 02xx xxx xxx - 02xx xxx xxx"
              disabled={!canManage}
            />
          </Field>
        </div>
        <Field label="Điểm ghi danh" hint="Ngăn cách các điểm bằng dấu ;">
          <Input
            value={String(v.enrollment_points ?? '')}
            onChange={f('enrollment_points')}
            placeholder="VD: CS1: … ; CS2: … ; Trung tâm: …"
            disabled={!canManage}
          />
        </Field>
        <Field
          label="Ban Giám hiệu"
          hint="Mỗi dòng một mục — tên và SĐT ngăn cách bằng dấu :"
        >
          <textarea {...flist('board')} />
        </Field>
        <Field label="Phòng / Trung tâm trực thuộc" hint="Mỗi dòng một mục">
          <textarea {...flist('departments')} />
        </Field>
        <Field label="Các khoa" hint="Mỗi dòng một mục">
          <textarea {...flist('faculties')} />
        </Field>
        <Field label="Bộ phận hỗ trợ thực hành / nhân sự" hint="Mỗi dòng một mục">
          <textarea {...flist('sub_units')} />
        </Field>
        <Field label="Danh sách cơ sở đào tạo" hint="Mỗi dòng một cơ sở">
          <textarea {...flist('facilities')} />
        </Field>
        <Field
          label="Cơ quan quản lý"
          hint="Mỗi dòng một mục — phạm vi và đơn vị ngăn cách bằng dấu :"
        >
          <textarea {...flist('authorities')} />
        </Field>
        <Field label="Căn cứ pháp lý" hint="Mỗi dòng một căn cứ">
          <textarea {...flist('legal_bases')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Liên hệ phần mềm — tên">
            <Input
              value={String(v.contact_name ?? '')}
              onChange={f('contact_name')}
              placeholder="VD: Thầy Thành"
              disabled={!canManage}
            />
          </Field>
          <Field label="Liên hệ phần mềm — SĐT">
            <Input
              value={String(v.contact_phone ?? '')}
              onChange={f('contact_phone')}
              placeholder="VD: 02xx xxx xxx"
              disabled={!canManage}
            />
          </Field>
        </div>
      </fieldset>
      <FormFooter err={err} pending={busy} canManage={canManage} />
    </form>
  );
}
