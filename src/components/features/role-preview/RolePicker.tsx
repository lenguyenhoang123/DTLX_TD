import { useState } from 'react';
import { Building2, GraduationCap, Handshake, Landmark, School, ShieldCheck } from 'lucide-react';
import type { UserRole } from '@/api/models';
import { ROLE_LABELS } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { CenterLogo } from '@/components/shared/v10-landing';
import type { HtmlMenuModel } from '@/configs/html-fidelity';
import { Button } from '@/components/ui/button';
import type { Records } from '../training/domain';
import type { DemoPerson } from '../training/preview-store';
import { demoPeople, demoPersonLabel, isDemoPersonRole, rolePickerGroups } from './role-picker-model';
import './role-picker.css';

const groupIcons = {
  council: Landmark,
  leadership: School,
  departments: GraduationCap,
  center: Building2,
  people: Handshake,
  system: ShieldCheck,
};

export function RolePicker({
  model, records, onEnter, onSample, onExit,
}: {
  model: HtmlMenuModel;
  records: Records;
  onEnter: (role: UserRole, person?: DemoPerson) => void;
  onSample: () => void;
  onExit: () => void;
}) {
  const groups = rolePickerGroups(model);
  const username = useAuthStore((s) => s.user?.username);
  const [selection, setSelection] = useState<Partial<Record<UserRole, string>>>({});

  return (
    <main className="role-picker" aria-labelledby="role-picker-title">
      <div className="role-picker-inner">
        <header className="role-picker-header">
          <CenterLogo alt="" width={36} height={36} />
          <div className="role-picker-brand">
            <strong>Trung tâm Đào tạo lái xe</strong>
            <small>{username ? `Đã đăng nhập: ${username}` : 'Xem thử không cần đăng nhập'}</small>
          </div>
          <Button variant="outline" size="sm" onClick={onExit}>Đăng xuất</Button>
        </header>
        <div className="role-picker-heading">
          <div>
            <h1 id="role-picker-title">Chọn vai trò để xem thử</h1>
            <p>Tài khoản quản trị tạm thời được xem phần mềm dưới mọi vai trò. Người dùng thật đăng nhập bằng tài khoản riêng và vào thẳng phần của mình.</p>
          </div>
          <Button variant="outline" size="sm" onClick={onSample}>Nạp dữ liệu mẫu</Button>
        </div>
        <div className="role-picker-groups">
          {groups.map(({ id, title, roles }) => {
            const Icon = groupIcons[id];
            return (
              <section key={id} data-group={id} aria-labelledby={`role-group-${id}`}>
                <h2 id={`role-group-${id}`}>{title}</h2>
                <div className="role-picker-cards">
                  {roles.map(([role, description]) => {
                    const needsPerson = isDemoPersonRole(role);
                    const people = needsPerson ? demoPeople(records, role) : [];
                    const selected = people.find((person) => person.id === selection[role]);
                    return (
                      <article className="role-picker-card" key={role}>
                        <div className="role-picker-enter">
                          <span className="role-picker-icon"><Icon size={18} aria-hidden="true" /></span>
                          <span>
                            <strong>{ROLE_LABELS[role]}</strong>
                            <small>{description}</small>
                          </span>
                        </div>
                        {needsPerson && (
                          <div className="role-picker-person">
                            <select
                              aria-label={`Chọn người – ${ROLE_LABELS[role]}`}
                              disabled={!people.length}
                              value={selected?.id ?? ''}
                              onChange={(event) => setSelection({ ...selection, [role]: event.target.value })}
                            >
                              <option value="">Chọn người</option>
                              {people.map((person) => <option key={person.id} value={person.id}>{demoPersonLabel(records, person)}</option>)}
                            </select>
                            {!people.length && <small>Chưa có dữ liệu. Hãy nạp dữ liệu mẫu.</small>}
                          </div>
                        )}
                        <Button
                          size="sm"
                          className="role-picker-go"
                          aria-label={`Vào – ${ROLE_LABELS[role]}`}
                          disabled={needsPerson && !selected}
                          onClick={() => onEnter(role, selected)}
                        >
                          Vào
                        </Button>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
