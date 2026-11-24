import { obtenerContexto } from "@/lib/sesion";
import { FormularioConfig } from "./formulario";

// Depende de la sesión: se renderiza en cada petición.
export const instant = false;

export default async function Configuracion() {
  const { organizacion, rol } = await obtenerContexto();
  return (
    <>
      <div className="head">
        <div>
          <h1>Datos de la explotación</h1>
          <p>{rol === "administrador" ? "Nombre y NIF que aparecerán en informes y exportaciones." : "Solo el administrador puede cambiar estos datos."}</p>
        </div>
      </div>
      <section className="panel">
        <FormularioConfig nombre={organizacion.nombre} nif={organizacion.nif} editable={rol === "administrador"} />
      </section>
    </>
  );
}
