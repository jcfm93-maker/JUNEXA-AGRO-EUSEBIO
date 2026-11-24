"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icono } from "./iconos";

const OPCIONES = [
  { href: "/campanas?nuevo=cultivo", texto: "Añadir cultivo" },
  { href: "/parcelas?nuevo=1", texto: "Nueva parcela" },
  { href: "/fincas?nuevo=1", texto: "Nueva finca" },
  { href: "/campanas?nuevo=campana", texto: "Nueva campaña" },
  { href: "/vehiculos?nuevo=1", texto: "Nuevo vehículo" },
  { href: "/vehiculos/mantenimientos?nuevo=1", texto: "Registrar mantenimiento" },
];

// Botón flotante "+" con accesos rápidos para dar de alta.
export function Fab({ puedeEditar }: { puedeEditar: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname();
  const [rutaVista, setRutaVista] = useState(ruta);
  if (ruta !== rutaVista) {
    setRutaVista(ruta);
    setAbierto(false);
  }
  const opciones = puedeEditar ? OPCIONES : OPCIONES.slice(-1);
  return (
    <>
      <button className="fab" type="button" aria-label="Añadir" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <Icono nombre={abierto ? "x" : "plus"} tam={30} />
      </button>
      {abierto && (
        <div className="fabmenu">
          {opciones.map((o) => (
            <Link key={o.href} href={o.href} onClick={() => setAbierto(false)}>
              {o.texto}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
