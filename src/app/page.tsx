import { UserButton } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { IntegrationCheck } from "@/components/integration-check";

const integrations = [
  {
    name: "Clerk",
    configured: Boolean(
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY,
    ),
    detail: "Login dan sesi pengguna",
  },
  {
    name: "Neon",
    configured: Boolean(process.env.DATABASE_URL && process.env.DIRECT_URL),
    detail: "PostgreSQL untuk data WMS",
  },
  {
    name: "Resend",
    configured: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL),
    detail: "Notifikasi dan email operasional",
  },
  {
    name: "Cloudflare R2",
    configured: Boolean(
      process.env.R2_ACCOUNT_ID &&
        process.env.R2_ACCESS_KEY_ID &&
        process.env.R2_SECRET_ACCESS_KEY &&
        process.env.R2_BUCKET_NAME,
    ),
    detail: "Penyimpanan dokumen dan bukti kirim",
  },
];

const clerkConfigured =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

export default async function Home() {
  await connection();

  if (!clerkConfigured) {
    return <SetupPage />;
  }

  return (
    <Suspense fallback={<LoadingPage />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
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
          Lengkapi environment variables layanan berikut untuk mengaktifkan login
          dan menjalankan tes koneksi.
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
          <strong>Mulai konfigurasi lokal</strong>
          <code>Copy-Item .env.example .env.local</code>
          <p>
            Isi nilainya di <code>.env.local</code>, lalu jalankan{" "}
            <code>npm run dev</code>. Jangan membagikan secret atau commit file
            environment.
          </p>
        </div>
        <p className="setup-footnote">
          Perlu bantuan membuat akun layanan? Gunakan dokumentasi resmi Neon,
          Clerk, Resend, dan Cloudflare.
        </p>
      </section>
    </main>
  );
}

async function AuthenticatedDashboard() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const user = await currentUser();
  const firstName = user?.firstName ?? "Tim Gudang";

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
          <span>{user?.primaryEmailAddress?.emailAddress ?? "Pengguna aktif"}</span>
          <UserButton />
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
              Setelah semua koneksi lulus, kita lanjutkan dengan migrasi skema
              WMS dan dashboard operasional per role.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

function LoadingPage() {
  return (
    <main className="setup-shell">
      <div className="loading-card">Memeriksa sesi pengguna…</div>
    </main>
  );
}
