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
import type { ReactNode } from 'react';
import type { ListOrgUnits200DataItem as Unit } from '@/api/models';
import {
  workAreas,
  responsibilityColumns,
  responsibilityRows,
  findReferenceUnit,
  schoolPersonnelGroups,
} from './school-org-reference';
import './school-org.css';

type Props = {
  units: Unit[];
  center?: Record<string, unknown>;
  pending: boolean;
  error?: string;
  onSelect: (unit: Unit) => void;
  afterDiagram?: ReactNode;
};
const icons = [BriefcaseBusiness, Megaphone, FolderOpen, Users, ClipboardCheck];
const tones = ['blue', 'orange', 'gold', 'cyan', 'red'];

export function SchoolOrgReference({ units, center: centerInfo, pending, error, onSelect, afterDiagram }: Props) {
  const board = findReferenceUnit(units, 'Hội đồng trường', 'BOARD');
  const executive = findReferenceUnit(units, 'Ban Giám hiệu', 'EXECUTIVE', [
    'Ban giám hiệu nhà trường',
  ]);
  const centerUnit = findReferenceUnit(units, 'Trung tâm Đào tạo lái xe', 'CENTER', ['Trung tâm ĐTLX']);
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
    centerUnit?.members?.find((m) => m.is_active && m.user_role === 'DIRECTOR')?.user_name ||
    centerUnit?.leader_name;
  const deputies = executive?.members?.filter(
    (m) => m.is_active && m.user_role === 'VICE_PRINCIPAL',
  ).length;
  const settingsList = (key: string) => {
    const value = centerInfo?.[key];
    if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && !!item.trim());
    return typeof value === 'string' ? value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean) : [];
  };
  const departments = settingsList('departments');
  const faculties = settingsList('faculties');
  const facilities = settingsList('facilities');
  const facilityDetails = (value: string) => {
    const [name, address, phone] = value.split(/\s+[–—-]\s+/).map((part) => part.trim());
    return { name: name || value, detail: [address, phone].filter(Boolean).join(' · ') };
  };
  const unconfigured = <p className="school-org-note">Chưa khai báo trong Cài đặt → Thông tin trung tâm</p>;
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
          {!unit && <span className="sr-only">Chưa liên kết đơn vị</span>}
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
              {departments.length ? departments.map((label, i) =>
                node(
                  label,
                  i === 1 ? GraduationCap : i === 4 ? ShieldCheck : Building2,
                  ['cyan', 'blue', 'green', 'pink', 'purple'][i % 5],
                  linked(label, [label.replace(/^Phòng /, '')]),
                ),
              ) : unconfigured}
            </div>
            <div className="school-org-group center">
              <h3>Khối trung tâm và cơ sở</h3>
              {node(
                'Trung tâm Đào tạo lái xe',
                CarFront,
                'blue',
                centerUnit,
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
              {facilities.length ? facilities.map((value) => {
                const facility = facilityDetails(value);
                return node(facility.name, MapPin, 'purple', linked(facility.name), facility.detail || undefined);
              }) : unconfigured}
            </div>
            <div className="school-org-group">
              <h3>Khối khoa chuyên môn</h3>
              {faculties.length ? faculties.map((label, i) =>
                node(
                  label,
                  GraduationCap,
                  ['blue', 'gold', 'pink', 'cyan', 'orange', 'green', 'purple'][i % 7],
                  linked(label),
                ),
              ) : unconfigured}
            </div>
          </div>
        </div>
        <p className="school-org-note">
          Đảng bộ, Công đoàn, Đoàn Thanh niên phối hợp hoạt động, không phải đơn vị chức năng.
          Sơ đồ theo báo cáo tự đánh giá của trường; các bộ phận trong Trung tâm ĐTLX là mô hình
          nghiệp vụ đề xuất – trường điều chỉnh theo quyết định thành lập.
        </p>
      </section>
      {afterDiagram}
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
      <h2>Phân công trách nhiệm theo quy trình</h2>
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
        trình minh họa tổ chức và phân công trách nhiệm.
      </p>
      <h2>Nhân sự chủ chốt</h2>
      <div className="school-org-people">
        {schoolPersonnelGroups(units).map((group) => people(group.title, group.units))}
      </div>
    </div>
  );
}
