import type { Instructor } from '@/api/models';

/** Đầu mối nộp hồ sơ: tên, điện thoại bấm gọi, liên kết Zalo khi giáo viên có dùng. */
export function ContactInfo({ contact }: { contact?: Pick<Instructor, 'full_name' | 'phone' | 'has_zalo'> }) {
  if (!contact) return <>—</>;
  // Số bị máy chủ che thì chỉ hiện chữ, không tạo liên kết hỏng.
  const digits = contact.phone && !/[*●•]/.test(contact.phone) ? contact.phone.replace(/\D/g, '') : '';
  return (
    <span>
      {contact.full_name ?? '—'}
      {contact.phone && (
        <span className="block whitespace-nowrap text-xs text-muted-foreground">
          {digits ? <a className="hover:underline" href={`tel:${digits}`}>{contact.phone}</a> : contact.phone}
          {contact.has_zalo && digits && (
            <> · <a className="text-primary hover:underline" href={`https://zalo.me/${digits}`} target="_blank" rel="noreferrer">Zalo</a></>
          )}
        </span>
      )}
    </span>
  );
}
