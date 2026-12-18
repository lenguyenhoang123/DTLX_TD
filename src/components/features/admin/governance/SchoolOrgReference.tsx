import {
  Building2,
  CarFront,
  ClipboardCheck,
  GraduationCap,
  Landmark,
  MapPin,
  Megaphone,
  ShieldCheck,
  Users,
  FolderOpen,
  BriefcaseBusiness,
} from 'lucide-react';
import type { ListOrgUnits200DataItem as Unit } from '@/api/models';
import {
  departments,
  faculties,
  campuses,
  campusAddresses,
  workAreas,
  responsibilityColumns,
  responsibilityRows,
  findReferenceUnit,
} from './school-org-reference';
import './school-org.css';

type Props = { units: Unit[]; pending: boolean; error?: string; onSelect: (unit: Unit) => void };
const icons = [BriefcaseBusiness, Megaphone, FolderOpen, Users, ClipboardCheck];
const tones = ['blue', 'orange', 'gold', 'cyan', 'red'];

export function SchoolOrgReference({ units, pending, error, onSelect }: Props) {
  const board = findReferenceUnit(units, 'Hội đồng trường', 'BOARD');
  const executive = findReferenceUnit(units, 'Ban Giám hiệu', 'EXECUTIVE', [
    'Ban giám hiệu nhà trường',
  ]);
  const center = findReferenceUnit(units, 'Trung tâm Đào tạo lái xe', 'CENTER', ['Trung tâm ĐTLX']);
  const status = pending ? 'Đang tải' : error ? 'Chưa tải được dữ liệu' : 'Chưa liên kết đơn vị';
  const linked = (label: string, aliases: string[] = []) =>
    findReferenceUnit(units, label, undefined, aliases);
  const chair =
    board?.members?.find((m) => m.is_active && m.user_role === 'BOARD_CHAIRMAN')?.user_name ||
    board?.leader_name;
  const principal =
    executive?.members?.find((m) => m.is_active && m.user_role === 'PRINCIPAL')?.user_name ||
    executive?.leader_name;
  const director =
    center?.members?.find((m) => m.is_active && m.user_role === 'DIRECTOR')?.user_name ||
    center?.leader_name;
  const deputies = executive?.members?.filter(
    (m) => m.is_active && m.user_role === 'VICE_PRINCIPAL',
  ).length;
  function node(
    label: string,
    Icon: typeof Building2,
    tone: string,
    unit?: Unit,
    subtitle?: string,
    variant = '',
  ) {
    const body = (
      <>
        <span className={'school-org-icon ' + tone}>
          <Icon aria-hidden size={21} />
        </span>
        <span className="school-org-node-text">
          <strong>{label}</strong>
          {subtitle && <small>{subtitle}</small>}
          {!unit && <small>{status}</small>}
        </span>
      </>
    );
    return unit ? (
      <button
        key={label}
        type="button"
        className={'school-org-node ' + variant}
        onClick={() => onSelect(unit)}
      >
        {body}
      </button>
    ) : (
      <div key={label} className={'school-org-node ' + variant}>
        {body}
      </div>
    );
  }
  function people(title: string, group: Unit[]) {
    const rows = group.flatMap((unit) =>
      (unit.members ?? []).filter((m) => m.is_active).map((m) => ({ ...m, unitName: unit.name })),
    );
    return (
      <section className="school-org-card" key={title}>
        <h3>{title}</h3>
        {rows.length ? (
          rows.map((m) => (
            <div className="school-org-person" key={m.id}>
              <small>{m.title || m.unitName}</small>
              <strong>{m.user_name || 'Chưa cập nhật'}</strong>
              {m.domain && <small>{m.domain}</small>}
            </div>
          ))
        ) : (
          <p className="school-org-note">
            {pending || error ? status : 'Chưa có nhân sự được phân công.'}
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="school-org-reference">
      <section className="school-org-card">
        {error && (
          <p role="alert" className="school-org-note">
            {error}
          </p>
        )}
        <div className="school-org-chart-stack">
          {node('HỘI ĐỒNG TRƯỜNG', Landmark, 'purple', board, chair, 'top')}
          <div className="school-org-connector" aria-hidden />
          {node(
            'BAN GIÁM HIỆU',
            ShieldCheck,
            'gold',
            executive,
            principal
              ? 'Hiệu trưởng ' + principal + (deputies ? ' · ' + deputies + ' Phó Hiệu trưởng' : '')
              : undefined,
            'executive',
          )}
          <div className="school-org-connector" aria-hidden />
          <div className="school-org-columns">
            <div className="school-org-group">
              <h3>Khối phòng chức năng</h3>
              {departments.map((label, i) =>
                node(
                  label,
                  i === 1 ? GraduationCap : i === 4 ? ShieldCheck : Building2,
                  ['cyan', 'blue', 'green', 'pink', 'purple'][i],
                  linked(label, [label.replace(/^Phòng /, '')]),
                ),
              )}
            </div>
            <div className="school-org-group center">
              <h3>Khối trung tâm và cơ sở</h3>
              {node(
                'Trung tâm Đào tạo lái xe',
                CarFront,
                'blue',
                center,
                director ? 'Giám đốc: ' + director : undefined,
                'driving',
              )}
              <div className="school-org-children">
                {workAreas
                  .slice(1)
                  .map((area, i) =>
                    node(area.title, icons[i + 1], tones[i + 1], linked(area.title)),
                  )}
              </div>
              {campuses.map((label) =>
                node(label, MapPin, 'purple', linked(label), campusAddresses[label]),
              )}
            </div>
            <div className="school-org-group">
              <h3>Khối khoa chuyên môn</h3>
              {faculties.map((label, i) =>
                node(
                  label,
                  GraduationCap,
                  ['blue', 'gold', 'pink', 'cyan', 'orange', 'green', 'purple'][i],
                  linked(label),
                ),
              )}
            </div>
          </div>
        </div>
        <p className="school-org-note">
          Sơ đồ tham chiếu theo tài liệu nhà trường. Đảng bộ, Công đoàn, Đoàn Thanh niên phối hợp
          hoạt động. Các đơn vị chưa liên kết cần được đối chiếu với danh sách quản lý thực tế.
        </p>
      </section>
      <h2>Trung tâm Đào tạo lái xe – 5 mảng nghiệp vụ</h2>
      <div className="school-org-areas">
        {workAreas.map((area, i) => {
          const Icon = icons[i];
          return (
            <section className="school-org-card school-org-area" key={area.title}>
              <h3>
                <span className={'school-org-icon ' + tones[i]}>
                  <Icon aria-hidden size={21} />
                </span>
                {i + 1}. {area.title}
              </h3>
              <p>{area.description}</p>
              <ul>
                {area.duties.map((duty) => (
                  <li key={duty}>{duty}</li>
                ))}
              </ul>
              <div className="school-org-role-line">
                <span className="school-org-note">Tài khoản trong phần mềm:</span>
                {area.roles.map((role) => (
                  <span className="school-org-role" key={role}>
                    {role}
                  </span>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <h2>Phân công trách nhiệm theo quy trình (RACI)</h2>
      <div className="school-org-table">
        <table>
          <thead>
            <tr>
              <th scope="col">Việc</th>
              {responsibilityColumns.map((col) => (
                <th scope="col" key={col}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {responsibilityRows.map((row) => (
              <tr key={row.task}>
                <th scope="row">{row.task}</th>
                {row.cells.map((cell, i) => (
                  <td key={responsibilityColumns[i]}>
                    {cell && <span className={'school-org-raci ' + cell}>{cell}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="school-org-note">
        TH: thực hiện · PD: phê duyệt, ký · PH: phối hợp · GS: giám sát. Đây là phân công theo quy
        trình tham chiếu, quyền và nhân sự thực tế quản lý theo API.
      </p>
      <h2>Nhân sự chủ chốt</h2>
      <div className="school-org-people">
        {people(
          'Hội đồng trường',
          units.filter((u) => u.is_active && u.kind === 'BOARD'),
        )}
        {people('Ban Giám hiệu', executive ? [executive] : [])}
        {people(
          'Trung tâm Đào tạo lái xe',
          center
            ? units.filter((u) => u.is_active && (u.id === center.id || u.parent_id === center.id))
            : [],
        )}
      </div>
    </div>
  );
}
