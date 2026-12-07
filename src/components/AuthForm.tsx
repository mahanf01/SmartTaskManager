"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api-client";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const isLogin = mode === "login";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(isLogin ? "/api/auth/login" : "/api/auth/register", { method: "POST", body: { email, password } });
      router.replace("/tasks");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-4 py-16">
      <h1 className="text-2xl font-semibold">SmartTaskManager</h1>
      <p className="mt-1 text-sm text-slate-600">{isLogin ? "Anmelden" : "Konto erstellen"}</p>

      <form onSubmit={submit} className="mt-8 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          E-Mail
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Passwort
          <input
            id="password"
            type="password"
            required
            minLength={isLogin ? undefined : 8}
            autoComplete={isLogin ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
          {!isLogin && <span className="text-xs font-normal text-slate-500">Mindestens 8 Zeichen</span>}
        </label>

        {error && (
          <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Bitte warten …" : isLogin ? "Anmelden" : "Registrieren"}
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-600">
        {isLogin ? "Noch kein Konto? " : "Schon registriert? "}
        <Link href={isLogin ? "/register" : "/login"} className="font-medium text-indigo-700 underline">
          {isLogin ? "Registrieren" : "Anmelden"}
        </Link>
      </p>
    </main>
  );
}
