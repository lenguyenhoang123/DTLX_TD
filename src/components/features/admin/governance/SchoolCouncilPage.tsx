import { Can } from '@/auth/PermissionGuard';
import { Button } from '@/components/ui/button';
import SchoolCouncilSummary from './SchoolCouncilSummary';
import { ResolutionRegister } from './ResolutionsPage';
import './school-governance.css';

/** Customer index(6).html vHdtruong, lines 2511–2519.
 * The council is the page; resolutions are a register within it.
 */
export default function SchoolCouncilPage() {
  return <ResolutionRegister school renderHeading={(openCreate) => <>
    <header className="school-council-hero">
      <div><h1>Hội đồng trường</h1><p>Quyết nghị chủ trương và giám sát. Số liệu tổng hợp, không có thông tin cá nhân học viên.</p></div>
      <Can permission="resolution:manage"><Button variant="outline" onClick={openCreate}>Ghi nghị quyết</Button></Can>
    </header>
    <SchoolCouncilSummary />
  </>} />;
}
