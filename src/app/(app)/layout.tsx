import { Avisos } from "@/components/cajon";
import { Fab } from "@/components/fab";
import { puedeEditar } from "@/lib/acciones";
import { obtenerContexto } from "@/lib/sesion";
import { accesoDirecto } from "@/lib/supabase/env";
import { Menu } from "./menu";

// Todas estas pantallas dependen de la sesión: se renderizan en cada petición.
export const instant = false;

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const { organizacion, rol } = await obtenerContexto();

  return (
    <>
      <Menu nombreEmpresa={organizacion.nombre} esAdmin={rol === "administrador"} conSesion={!accesoDirecto()} />
      <div className="page">
        <main id="main">{children}</main>
      </div>
      <Fab puedeEditar={puedeEditar(rol)} />
      <Avisos />
    </>
  );
}
