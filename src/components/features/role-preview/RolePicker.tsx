import { useState } from 'react';
import { ArrowRight, Building2, GraduationCap, Handshake, Landmark, School, ShieldCheck } from 'lucide-react';
import type { UserRole } from '@/api/models';
import { ROLE_LABELS } from '@/auth/permissions';
import { appConfig } from '@/configs/base';
import type { HtmlMenuModel } from '@/configs/html-fidelity';
import { Button } from '@/components/ui/button';
import type { Records } from '../training/domain';
import type { DemoPerson } from '../training/preview-store';
import { demoPeople, isDemoPersonRole, rolePickerGroups } from './role-picker-model';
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
  const [selection, setSelection] = useState<Partial<Record<UserRole, string>>>({});
  const count = groups.reduce((total, { roles }) => total + roles.length, 0);

  return (
    <main className="role-picker" aria-labelledby="role-picker-title">
      <div className="role-picker-inner">
        <header className="role-picker-header">
          <img src={appConfig.logoUrl} alt="" width={36} height={36} />
          <strong>Trung tâm Đào tạo lái xe</strong>
          <Button variant="outline" size="sm" onClick={onExit}>Đăng xuất</Button>
        </header>
        <div className="role-picker-heading">
          <h1 id="role-picker-title">Chọn vai trò xem thử</h1>
          <p>{count} vai trò</p>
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
                        <button
                          type="button"
                          className="role-picker-enter"
                          disabled={needsPerson && !selected}
                          onClick={() => onEnter(role, selected)}
                        >
                          <span className="role-picker-icon"><Icon size={18} aria-hidden="true" /></span>
                          <span>
                            <strong>{ROLE_LABELS[role]}</strong>
                            <small>{description}</small>
                          </span>
                          <ArrowRight size={16} aria-hidden="true" />
                        </button>
                        {needsPerson && (
                          <div className="role-picker-person">
                            <select
                              aria-label={`Chọn người – ${ROLE_LABELS[role]}`}
                              disabled={!people.length}
                              value={selected?.id ?? ''}
                              onChange={(event) => setSelection({ ...selection, [role]: event.target.value })}
                            >
                              <option value="">Chọn người</option>
                              {people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                            </select>
                            {!people.length && <small>Chưa có dữ liệu. Hãy nạp dữ liệu mẫu.</small>}
                          </div>
                        )}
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
