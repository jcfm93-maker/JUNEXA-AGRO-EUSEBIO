"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENLACES: { href: string; texto: string; fase?: number; soloAdmin?: boolean }[] = [
  { href: "/", texto: "Inicio" },
  { href: "/fincas", texto: "Fincas y parcelas", fase: 2 },
  { href: "/campanas", texto: "Campañas", fase: 2 },
  { href: "/gastos", texto: "Gastos", fase: 3 },
  { href: "/ingresos", texto: "Cosechas e ingresos", fase: 4 },
  { href: "/agua", texto: "Agua", fase: 5 },
  { href: "/documentos", texto: "Documentos", fase: 6 },
  { href: "/historico", texto: "Histórico", soloAdmin: true },
  { href: "/configuracion", texto: "Configuración" },
];

export function Menu({ esAdmin }: { esAdmin: boolean }) {
  const ruta = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {ENLACES.filter((e) => !e.soloAdmin || esAdmin).map((e) => {
        if (e.fase) {
          return (
            <li key={e.href} className="flex min-h-11 items-center justify-between rounded-lg px-3 text-sm text-gris">
              {e.texto}
              <span className="text-xs">Próximamente</span>
            </li>
          );
        }
        const activo = e.href === "/" ? ruta === "/" : ruta.startsWith(e.href);
        return (
          <li key={e.href}>
            <Link
              href={e.href}
              aria-current={activo ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3 text-sm ${
                activo ? "bg-campo-claro font-semibold text-campo-oscuro" : "text-tinta-suave hover:bg-fondo"
              }`}
            >
              {e.texto}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
