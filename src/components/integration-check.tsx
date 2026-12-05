"use client";

import { useState } from "react";

type IntegrationResult = {
  name: string;
  status: "connected" | "not_configured" | "failed";
  detail: string;
};

type CheckResponse = {
  services: IntegrationResult[];
};

export function IntegrationCheck() {
  const [results, setResults] = useState<IntegrationResult[] | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  async function runCheck() {
    setIsChecking(true);
    setRequestError(null);
    try {
      const response = await fetch("/api/setup/check", { method: "POST" });
      const body = (await response.json()) as CheckResponse | { error: string };
      if (!response.ok || !("services" in body)) {
        setRequestError("error" in body ? body.error : "Tes koneksi gagal.");
        return;
      }
      setResults(body.services);
    } catch (error) {
      console.error("Integration check request failed", error);
      setRequestError("Tidak bisa menghubungi server. Coba lagi sebentar.");
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <section className="check-panel" aria-labelledby="check-title">
      <div className="check-panel-header">
        <div>
          <h2 id="check-title">Tes koneksi layanan</h2>
          <p>
            Menguji sesi Clerk, query Neon, daftar objek R2, dan token Resend.
            Tidak ada email yang dikirim.
          </p>
        </div>
        <button
          className="primary-button"
          disabled={isChecking}
          onClick={runCheck}
          type="button"
        >
          {isChecking ? "Memeriksa…" : "Jalankan tes"}
        </button>
      </div>

      {results && (
        <div className="check-results" aria-live="polite">
          {results.map((result) => (
            <div className="check-result" key={result.name}>
              <strong>{result.name}</strong>
              <span className={result.status === "connected" ? "connected" : "failed"}>
                {result.detail}
              </span>
            </div>
          ))}
        </div>
      )}
      {requestError && <p className="check-error" role="alert">{requestError}</p>}
      <p className="check-note">
        Tes membaca status sesi, menjalankan query SELECT 1, membaca paling banyak
        satu nama objek dari R2, serta memeriksa daftar domain Resend.
      </p>
    </section>
  );
}
