"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icono, Logo, type NombreIcono } from "@/components/iconos";

type Sub = { href?: string; texto: string; icono: NombreIcono; fase?: number; soloAdmin?: boolean };
type Grupo = { id: string; texto: string; icono: NombreIcono; items: Sub[] };

function grupos(nombreEmpresa: string): Grupo[] {
  return [
    {
      id: "fincas",
      texto: "Fincas",
      icono: "trend",
      items: [
        { href: "/fincas", texto: "Todas las fincas", icono: "list" },
        { href: "/fincas?nuevo=1", texto: "Nueva finca", icono: "plus" },
      ],
    },
    {
      id: "parcelas",
      texto: "Parcelas",
      icono: "layers",
      items: [
        { href: "/parcelas", texto: "Listado de parcelas", icono: "list" },
        { href: "/campanas", texto: "Campañas y cultivos", icono: "tractor" },
        { texto: "Gastos", icono: "coins", fase: 3 },
        { texto: "Cosechas e ingresos", icono: "cart", fase: 4 },
        { texto: "Agua", icono: "drop", fase: 5 },
        { texto: "Documentos", icono: "doc", fase: 6 },
        { href: "/historico", texto: "Histórico", icono: "history", soloAdmin: true },
      ],
    },
    {
      id: "vehiculos",
      texto: "Vehículos y maquinaria",
      icono: "tractor",
      items: [
        { href: "/vehiculos", texto: "Listado y vencimientos", icono: "list" },
        { href: "/vehiculos/mantenimientos", texto: "Mantenimientos", icono: "gear" },
        { href: "/vehiculos?nuevo=1", texto: "Nuevo vehículo", icono: "plus" },
        { texto: "Gasóleo y horas de uso", icono: "drop", fase: 3 },
      ],
    },
    {
      id: "empresa",
      texto: nombreEmpresa,
      icono: "users",
      items: [
        { href: "/configuracion", texto: "Datos de la explotación", icono: "doc" },
        { href: "/configuracion/usuarios", texto: "Usuarios y permisos", icono: "users" },
      ],
    },
  ];
}

const sinQuery = (h: string) => h.split("?")[0];

export function Menu({ nombreEmpresa, esAdmin, conSesion }: { nombreEmpresa: string; esAdmin: boolean; conSesion: boolean }) {
  const ruta = usePathname();
  const lista = grupos(nombreEmpresa).map((g) => ({ ...g, items: g.items.filter((i) => !i.soloAdmin || esAdmin) }));
  const grupoActual = lista.find((g) => g.items.some((i) => i.href && !i.href.includes("?") && sinQuery(i.href) === ruta))?.id ?? null;

  const [abierto, setAbierto] = useState(false);
  const [grupo, setGrupo] = useState<string | null>(grupoActual);
  const [aviso, setAviso] = useState<string | null>(null);

  // Al navegar: cerrar el cajón en móvil y abrir el grupo de la pantalla actual.
  const [rutaVista, setRutaVista] = useState(ruta);
  if (ruta !== rutaVista) {
    setRutaVista(ruta);
    setAbierto(false);
    setGrupo(grupoActual);
  }

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2600);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [abierto]);

  return (
    <>
      <nav className={`nav${abierto ? " open" : ""}`} id="nav" aria-label="Menú principal">
        <div className="nav-head">
          <Link className="logo" href="/">
            <Logo tam={64} />
          </Link>
          <button className="iconbtn nav-close" type="button" aria-label="Cerrar menú" onClick={() => setAbierto(false)}>
            <Icono nombre="x" tam={26} />
          </button>
        </div>
        <div className="nav-scroll">
          <Link className="nav-item" href="/" aria-current={ruta === "/" ? "page" : undefined}>
            <Icono nombre="home" className="ic" />
            Inicio
          </Link>
          {lista.map((g) => {
            const open = grupo === g.id;
            return (
              <div key={g.id}>
                <button
                  className={`nav-item${open ? " group-open" : ""}`}
                  type="button"
                  aria-expanded={open}
                  aria-controls={`g-${g.id}`}
                  onClick={() => setGrupo(open ? null : g.id)}
                >
                  <Icono nombre={g.icono} className="ic" />
                  {g.texto}
                  <Icono nombre="chev" className="chev" />
                </button>
                <div className="sub" id={`g-${g.id}`} hidden={!open}>
                  {g.items.map((i) =>
                    i.href ? (
                      <Link
                        key={i.texto}
                        href={i.href}
                        aria-current={!i.href.includes("?") && i.href === ruta ? "page" : undefined}
                        onClick={() => setAbierto(false)}
                      >
                        <Icono nombre={i.icono} />
                        {i.texto}
                      </Link>
                    ) : (
                      <button key={i.texto} type="button" onClick={() => setAviso(`${i.texto} llegará en la fase ${i.fase}.`)}>
                        <Icono nombre={i.icono} />
                        {i.texto}
                        <span className="soon">Fase {i.fase}</span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            );
          })}
          {esAdmin && (
            <Link className="nav-item" href="/administrador" aria-current={ruta === "/administrador" ? "page" : undefined}>
              <Icono nombre="gear" className="ic" />
              Administrador
            </Link>
          )}
        </div>
        <div className="nav-foot">
          <Link href="/acerca" className="nav-foot-btn">
            <Icono nombre="info" tam={22} />
            Acerca de
          </Link>
          {conSesion && (
            <>
              <span className="sep" aria-hidden />
              <form action="/auth/salir" method="post">
                <button type="submit">
                  <Icono nombre="out" tam={22} />
                  Cerrar sesión
                </button>
              </form>
            </>
          )}
        </div>
      </nav>
      {abierto && <div className="navscrim" onClick={() => setAbierto(false)} />}

      <header className="topbar">
        <button
          className="iconbtn"
          type="button"
          aria-label="Abrir menú"
          aria-controls="nav"
          aria-expanded={abierto}
          onClick={() => setAbierto(true)}
        >
          <Icono nombre="menu" tam={28} />
        </button>
        <Link className="logo" href="/">
          <Logo tam={40} />
        </Link>
      </header>
      {aviso && (
        <div className="toast" role="status">
          {aviso}
        </div>
      )}
    </>
  );
}
