"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

const LINKS = [
  { href: "/tasks", label: "Offen" },
  { href: "/tasks/done", label: "Erledigt" },
  { href: "/account", label: "Konto" },
];

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span className="font-semibold">SmartTaskManager</span>
        <nav className="flex gap-1 text-sm">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="rounded-md px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-800"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={logout} className="btn-secondary ml-auto">
          Abmelden
        </button>
      </div>
    </header>
  );
}
