import { UserRole } from "@/generated/prisma/enums";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { IntegrationCheck } from "@/components/integration-check";
import type { AuthenticatedUser } from "@/lib/auth-session";
import { getAuthenticatedUser, hasConfiguredOwner } from "@/lib/auth-session";

const integrations = [
  {
    name: "Login email/password",
    configured: Boolean(process.env.DATABASE_URL && process.env.OWNER_SETUP_TOKEN),
    detail: "Akun dan sesi disimpan di Neon",
  },
  {
    name: "Neon",
    configured: Boolean(process.env.DATABASE_URL),
    detail: "PostgreSQL untuk akun dan data WMS",
  },
  {
    name: "Resend",
    configured: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
    detail: "Notifikasi dan email operasional",
  },
  {
    name: "Cloudflare R2",
    configured: true,
    detail: "Worker binding ke bucket gudangin",
  },
];

const roleLabels: Record<UserRole, string> = {
  PENDING: "Menunggu aktivasi",
  OWNER: "Owner",
  SALES: "Sales",
  SALES_ADMIN: "Admin Sales",
  FINANCE: "Keuangan",
  COLLECTION: "Penagihan",
  DELIVERY: "Pengiriman",
  WAREHOUSE: "Gudang",
};

export default async function Home() {
  await connection();

  if (!process.env.DATABASE_URL) {
    return <SetupPage />;
  }

  if (!(await hasConfiguredOwner())) {
    redirect("/setup/owner");
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/sign-in");
  }

  return <AuthenticatedDashboard user={user} />;
}

function SetupPage() {
  const readyCount = integrations.filter((integration) => integration.configured).length;

  return (
    <main className="setup-shell">
      <section className="setup-card">
        <div className="brand-lockup">
          <div className="brand-mark">G</div>
          <span>
            gudang<span className="brand-accent">in</span>
          </span>
        </div>
        <div className="eyebrow">MANAJEMEN GUDANG, SATU TEMPAT</div>
        <h1>Fondasi WMS kamu sedang disiapkan.</h1>
        <p className="setup-intro">
          Lengkapi environment production berikut untuk mengaktifkan login dan
          menjalankan tes koneksi.
        </p>

        <div className="setup-progress">
          <span>Integrasi terkonfigurasi</span>
          <strong>{readyCount} / {integrations.length}</strong>
        </div>
        <div className="integration-list">
          {integrations.map((integration) => (
            <div className="integration-row" key={integration.name}>
              <span className={`service-icon ${integration.configured ? "service-ready" : ""}`}>
                {integration.name === "Cloudflare R2" ? "R2" : integration.name.slice(0, 1)}
              </span>
              <span className="service-copy">
                <strong>{integration.name}</strong>
                <small>{integration.detail}</small>
              </span>
              <span className={`service-status ${integration.configured ? "status-ready" : ""}`}>
                {integration.configured ? "Siap dites" : "Belum diatur"}
              </span>
            </div>
          ))}
        </div>

        <div className="setup-instructions">
          <strong>Konfigurasi Worker production</strong>
          <p>
            Tambahkan <code>DATABASE_URL</code> dan <code>OWNER_SETUP_TOKEN</code>{" "}
            sebagai secrets, lalu jalankan migrasi Prisma. File environment lokal
            tidak otomatis dipakai oleh Worker.
          </p>
        </div>
        <p className="setup-footnote">
          Login memakai email/password, sesi tersimpan di Neon, dan pendaftaran
          umum ditutup.
        </p>
      </section>
    </main>
  );
}

function AuthenticatedDashboard({ user }: { user: AuthenticatedUser }) {
  const firstName = user.fullName?.split(/\s+/)[0] ?? "Tim Gudang";

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand-lockup" href="/">
          <span className="brand-mark">G</span>
          <span>
            gudang<span className="brand-accent">in</span>
          </span>
        </Link>
        <div className="signed-in-user">
          <span>{user.email ?? "Pengguna aktif"}</span>
          <strong>{roleLabels[user.role]}</strong>
          <Link className="secondary-button" href="/master-data">Data master</Link>
          {user.role === UserRole.OWNER && (
            <Link className="secondary-button" href="/users">Akun staf</Link>
          )}
          <form action="/api/auth/logout" method="post">
            <button className="secondary-button" type="submit">Keluar</button>
          </form>
        </div>
      </header>

      <section className="dashboard-content">
        <p className="eyebrow">WORKSPACE OPERASIONAL</p>
        <h1>Selamat datang, {firstName}.</h1>
        <p className="dashboard-intro">
          Login berhasil. Pastikan koneksi layanan siap sebelum kita mulai
          membangun alur stok dan pesanan.
        </p>

        <IntegrationCheck />

        <div className="next-step-card">
          <span className="next-step-number">01</span>
          <div>
            <strong>Langkah berikutnya</strong>
            <p>
              Setelah semua koneksi lulus, kita lanjutkan dengan dashboard
              operasional dan alur kerja sesuai role.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
