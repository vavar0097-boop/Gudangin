import { UserRole } from "@/generated/prisma/enums";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth-session";
import { getPrismaClient } from "@/lib/prisma";

type UsersPageProps = {
  searchParams: Promise<{ created?: string; error?: string }>;
};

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

const errorMessages: Record<string, string> = {
  email: "Email tersebut sudah memiliki password.",
  invalid: "Periksa kembali nama, email, role, dan password (minimal 12 karakter).",
};

export default async function UsersPage({ searchParams }: UsersPageProps) {
  await connection();
  const currentUser = await getAuthenticatedUser();
  if (!currentUser) {
    redirect("/sign-in");
  }
  if (currentUser.role !== UserRole.OWNER) {
    redirect("/");
  }

  const users = await getPrismaClient().userProfile.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, fullName: true, email: true, role: true, isActive: true },
  });
  const { created, error } = await searchParams;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand-lockup" href="/">
          <span className="brand-mark">G</span>
          <span>
            gudang<span className="brand-accent">in</span>
          </span>
        </Link>
        <Link className="secondary-button users-back" href="/">Kembali</Link>
      </header>

      <section className="dashboard-content">
        <p className="eyebrow">AKSES TIM</p>
        <h1>Kelola akun pengguna</h1>
        <p className="dashboard-intro">
          Buat akun staf dan tetapkan role. Pendaftaran publik dinonaktifkan.
        </p>

        <section className="check-panel">
          <h2>Tambah akun</h2>
          <form className="auth-form" action="/api/auth/users" method="post">
            <label>
              Nama lengkap
              <input autoComplete="name" maxLength={100} name="fullName" required />
            </label>
            <label>
              Email
              <input
                autoComplete="email"
                maxLength={254}
                name="email"
                required
                type="email"
              />
            </label>
            <label>
              Role
              <select defaultValue="" name="role" required>
                <option disabled value="">Pilih role</option>
                {Object.entries(roleLabels)
                  .filter(([role]) => role !== UserRole.PENDING)
                  .map(([role, label]) => (
                    <option key={role} value={role}>{label}</option>
                  ))}
              </select>
            </label>
            <label>
              Password awal
              <input
                autoComplete="new-password"
                maxLength={128}
                minLength={12}
                name="password"
                required
                type="password"
              />
              <small>Minimal 12 karakter. Berikan password awal lewat kanal aman.</small>
            </label>
            {created === "1" && <p className="auth-success">Akun berhasil dibuat.</p>}
            {error && (
              <p className="auth-error" role="alert">
                {errorMessages[error] ?? "Tidak bisa membuat akun."}
              </p>
            )}
            <button className="primary-button auth-submit" type="submit">
              Buat akun
            </button>
          </form>
        </section>

        <section className="user-list" aria-labelledby="users-title">
          <h2 id="users-title">Akun terdaftar</h2>
          {users.map((user) => (
            <div className="user-row" key={user.id}>
              <div>
                <strong>{user.fullName ?? "Tanpa nama"}</strong>
                <span>{user.email ?? "Email belum diatur"}</span>
              </div>
              <span>{roleLabels[user.role]}</span>
              <small>{user.isActive ? "Aktif" : "Nonaktif"}</small>
            </div>
          ))}
        </section>
      </section>
    </main>
  );
}
