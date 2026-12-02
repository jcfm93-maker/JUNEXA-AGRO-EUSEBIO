"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currentUser, signOut } from "@/lib/auth";
import { APP_NAME, DEMO_MODE } from "@/lib/config";
import { MODULES } from "@/lib/modules";

const NAV = [
  { href: "/inicio", label: "Inicio", icon: "🏠" },
  { href: "/mapa", label: "Parcelas", icon: "🗺️" },
  ...MODULES.map((m) => ({ href: `/m/${m.slug}`, label: m.title, icon: m.icon })),
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    currentUser().then((u) => {
      if (!u) router.replace("/login");
      setUser(u);
    });
  }, [router]);

  if (!user) return null;

  async function salir() {
    await signOut();
    router.replace("/login");
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="marca">
          <span className="marca-logo">🌱</span> {APP_NAME}
        </div>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`nav-link ${path.startsWith(n.href) ? "activo" : ""}`}>
            <span className="nav-ico">{n.icon}</span> {n.label}
          </Link>
        ))}
        <div className="pie">
          <span>Conectado como <b>{user}</b>{DEMO_MODE ? " (demo)" : ""}</span>
          <button onClick={salir}>Salir</button>
        </div>
      </aside>
      <main className="main">{children}</main>
      <nav className="bottom-nav">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={path.startsWith(n.href) ? "activo" : ""}>
            <span className="nav-ico">{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
