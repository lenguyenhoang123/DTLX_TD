import { OnlineAdmissionsTab } from './OnlineAdmissionsTab';

export default function OnlineAdmissionsPage() {
  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Hồ sơ online</h1>
          <p className="mt-1 text-sm text-muted-foreground">Tiếp nhận, xem xét và theo dõi hồ sơ đăng ký tuyển sinh trực tuyến.</p>
        </div>
      </header>
      <OnlineAdmissionsTab />
    </section>
  );
}
