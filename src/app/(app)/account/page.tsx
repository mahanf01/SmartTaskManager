"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SuggestionQuality } from "@/components/SuggestionQuality";
import { api, errorMessage } from "@/lib/api-client";

export default function AccountPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    if (!window.confirm("Konto und alle Aufgaben endgültig löschen? Das kann nicht rückgängig gemacht werden.")) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/account", { method: "DELETE", body: { password } });
      router.replace("/login");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SuggestionQuality />
      <section className="max-w-md rounded-lg border border-red-200 bg-white p-4">
        <h1 className="text-lg font-semibold">Konto löschen</h1>
        <p className="mt-1 text-sm text-slate-600">
          Dein Konto und alle Aufgaben werden endgültig gelöscht. Zur Sicherheit brauchen wir dein Passwort.
        </p>
        <form onSubmit={deleteAccount} className="mt-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Passwort
            <input
              id="delete-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </label>
          {error && (
            <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60">
            {busy ? "Wird gelöscht …" : "Konto endgültig löschen"}
          </button>
        </form>
      </section>
    </div>
  );
}
