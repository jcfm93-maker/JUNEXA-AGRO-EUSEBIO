import { obtenerContexto } from "@/lib/sesion";
import { Menu } from "./menu";

// Todas estas pantallas dependen de la sesión: se renderizan en cada petición.
export const instant = false;

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const { organizacion, usuario, rol } = await obtenerContexto();

  return (
    <div className="flex min-h-screen flex-wrap">
      <nav
        aria-label="Menú principal"
        className="flex w-full flex-col gap-4 border-b border-linea bg-white p-4 md:min-h-screen md:w-64 md:border-r md:border-b-0"
      >
        <p className="px-3 pt-1 font-titulo text-xl font-semibold text-campo-oscuro">JUNEXA Agro</p>
        <Menu esAdmin={rol === "administrador"} />
        <div className="mt-auto border-t border-linea px-3 pt-4 text-sm text-gris">
          <p className="font-medium text-tinta">{organizacion.nombre}</p>
          <p className="truncate">{usuario.email}</p>
          <p className="capitalize">{rol}</p>
          <form action="/auth/salir" method="post" className="mt-3">
            <button className="min-h-11 font-semibold text-campo hover:text-campo-oscuro">Cerrar sesión</button>
          </form>
        </div>
      </nav>
      <main className="min-w-0 flex-[999_1_560px] p-6 md:p-8">{children}</main>
    </div>
  );
}
