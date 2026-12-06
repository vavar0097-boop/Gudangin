import Link from "next/link";

type AuthFormProps = {
  mode: "sign-in" | "owner-setup";
  error?: string;
};

const errorMessages: Record<string, string> = {
  configuration: "Konfigurasi server belum lengkap. Hubungi administrator.",
  closed: "Pembuatan owner pertama sudah selesai.",
  email: "Email tersebut sudah digunakan.",
  invalid: "Data tidak valid atau token/password salah.",
  "rate-limited": "Terlalu banyak percobaan. Coba lagi dalam 15 menit.",
};

export function AuthForm({ mode, error }: AuthFormProps) {
  const isOwnerSetup = mode === "owner-setup";
  const setupUnavailable = isOwnerSetup && error === "configuration";

  return (
    <main className="setup-shell">
      <section className="setup-card auth-card">
        <Link className="brand-lockup" href="/">
          <span className="brand-mark">G</span>
          <span>
            gudang<span className="brand-accent">in</span>
          </span>
        </Link>
        <p className="eyebrow">MANAJEMEN GUDANG, SATU TEMPAT</p>
        <h1>{isOwnerSetup ? "Buat akun owner pertama" : "Masuk ke Gudangin"}</h1>
        <p className="setup-intro">
          {isOwnerSetup
            ? "Pendaftaran umum ditutup. Gunakan token setup satu kali untuk mengaktifkan owner."
            : "Masuk dengan akun Gudangin yang dibuat oleh owner."}
        </p>

        {setupUnavailable ? (
          <p className="auth-error" role="alert">
            Konfigurasi Neon atau <code>OWNER_SETUP_TOKEN</code> belum tersedia di
            Worker production.
          </p>
        ) : (
          <form
            className="auth-form"
            action={isOwnerSetup ? "/api/auth/bootstrap-owner" : "/api/auth/login"}
            method="post"
          >
            {isOwnerSetup && (
              <label>
                Nama lengkap
                <input autoComplete="name" maxLength={100} name="fullName" required />
              </label>
            )}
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
              Password
              <input
                autoComplete={isOwnerSetup ? "new-password" : "current-password"}
                maxLength={128}
                minLength={isOwnerSetup ? 12 : undefined}
                name="password"
                required
                type="password"
              />
              {isOwnerSetup && <small>Minimal 12 karakter.</small>}
            </label>
            {isOwnerSetup && (
              <label>
                Token setup owner
                <input
                  autoComplete="off"
                  maxLength={256}
                  minLength={32}
                  name="setupToken"
                  required
                  type="password"
                />
              </label>
            )}
            {error && (
              <p className="auth-error" role="alert">
                {errorMessages[error] ?? "Tidak bisa memproses permintaan."}
              </p>
            )}
            <button className="primary-button auth-submit" type="submit">
              {isOwnerSetup ? "Buat owner" : "Masuk"}
            </button>
          </form>
        )}

        {isOwnerSetup && (
          <p className="setup-footnote">
            Setelah owner berhasil dibuat, hapus <code>OWNER_SETUP_TOKEN</code> dari
            secrets Worker.
          </p>
        )}
      </section>
    </main>
  );
}
