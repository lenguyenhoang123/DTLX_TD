import { useState } from 'react';
import { Field, Input } from '@/components/shared/Field';
import { type JsonMap, type FormProps, stripEmpty } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

export function CenterInfoForm({ initial, onSave, pending, canManage }: FormProps) {
  const [v, setV] = useState<JsonMap>(initial);
  const [err, setErr] = useState('');
  const f = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((o) => ({ ...o, [k]: e.target.value }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!String(v.name ?? '').trim()) {
          setErr('Tên trung tâm là bắt buộc.');
          return;
        }
        setErr('');
        onSave(stripEmpty(v));
      }}
    >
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
        <Field label="Mã cơ sở đào tạo">
          <Input
            value={String(v.facility_code ?? '')}
            onChange={f('facility_code')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
        </Field>
        <Field label="Số GPHĐ đào tạo">
          <Input
            value={String(v.license_no ?? '')}
            onChange={f('license_no')}
            disabled={!canManage}
          />
        </Field>
        <Field label="Giám đốc đứng tên">
          <Input
            value={String(v.director_name ?? '')}
            onChange={f('director_name')}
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
        <Field label="Nơi gửi Báo cáo 1">
          <Input
            value={String(v.report1_destination ?? '')}
            onChange={f('report1_destination')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
        </Field>
        <Field label="Nơi đăng ký sát hạch">
          <Input
            value={String(v.exam_registration_place ?? '')}
            onChange={f('exam_registration_place')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
        </Field>
        <Field label="Nơi sát hạch">
          <Input
            value={String(v.exam_place ?? '')}
            onChange={f('exam_place')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
        </Field>
        <Field label="Logo (file key)" hint="Object key trong kho tài liệu — upload qua phân hệ tài liệu.">
          <Input
            value={String(v.logo_file_key ?? '')}
            onChange={f('logo_file_key')}
            placeholder="Chưa cấu hình"
            disabled={!canManage}
          />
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
              placeholder="VD: 02723 641 313 · 02723 871 242"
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
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}
